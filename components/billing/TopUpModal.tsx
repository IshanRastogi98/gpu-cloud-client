"use client";

import { useState, useRef, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
import type { ApiResponse } from "@/types/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Wallet } from "lucide-react";
import Script from "next/script";

interface TopUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void; // caller refreshes balance after confirmed credit
}

type CheckoutStatus = "idle" | "creating" | "awaiting" | "confirming" | "done" | "failed";

const PRESETS_PAISE = [5000, 10000, 20000, 50000] as const; // ₹50, ₹100, ₹200, ₹500

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description: string;
  theme: { color: string };
  handler: (response: { razorpay_payment_id: string }) => void;
  modal: { ondismiss: () => void };
}

interface RazorpayInstance {
  open: () => void;
}

export function TopUpModal({ isOpen, onClose, onSuccess }: TopUpModalProps) {
  const [status, setStatus] = useState<CheckoutStatus>("idle");
  const [selectedPaise, setSelectedPaise] = useState<number>(PRESETS_PAISE[1]); // default ₹100
  const [customInput, setCustomInput] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollStartRef = useRef<number>(0);

  // Amount the user actually requested — used in success message instead of balance delta
  // to avoid confusion if a concurrent debit lands during the polling window.
  const requestedPaise = customInput
    ? Math.round(parseFloat(customInput) * 100)
    : selectedPaise;

  function stopPolling() {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }

  // Clean up polling on unmount
  useEffect(() => () => stopPolling(), []);

  function handleClose() {
    if (status === "creating" || status === "awaiting") return;
    stopPolling();
    setStatus("idle");
    setStatusMsg("");
    setCustomInput("");
    setSelectedPaise(PRESETS_PAISE[1]);
    onClose();
  }

  function startPolling(balanceBefore: number) {
    const MAX_POLL_MS = 30_000;
    const POLL_INTERVAL_MS = 2_000;

    pollStartRef.current = Date.now();
    setStatus("confirming");
    setStatusMsg("Payment captured! Confirming with server...");

    pollTimerRef.current = setInterval(async () => {
      if (Date.now() - pollStartRef.current > MAX_POLL_MS) {
        stopPolling();
        setStatus("done");
        setStatusMsg("Payment received. Balance will reflect shortly — refresh to check.");
        return;
      }

      try {
        const res = await axios.get<ApiResponse<{ creditsBalancePaise: number }>>("/api/user/balance");
        const current = res.data.data?.creditsBalancePaise ?? balanceBefore;
        if (current > balanceBefore) {
          stopPolling();
          setStatus("done");
          setStatusMsg(`Top-up confirmed! ₹${requestedPaise / 100} added to your wallet.`);
          onSuccess();
        }
      } catch (err) {
        logger.info({ err }, "[TopUpModal] balance poll failed, retrying");
      }
    }, POLL_INTERVAL_MS);
  }

  async function handleTopUp() {
    const amountPaise = requestedPaise;

    if (isNaN(amountPaise) || amountPaise < 5000) {
      toast.error("Minimum top-up is ₹50");
      return;
    }
    if (amountPaise > 10_000_000) {
      toast.error("Maximum top-up is ₹1,00,000");
      return;
    }

    setStatus("creating");
    setStatusMsg("");

    try {
      // Snapshot balance before payment so we can detect the increase in polling
      let balanceBefore = 0;
      try {
        const balRes = await axios.get<ApiResponse<{ creditsBalancePaise: number }>>("/api/user/balance");
        balanceBefore = balRes.data.data?.creditsBalancePaise ?? 0;
      } catch {
        // Non-fatal: polling will still work, just using 0 as baseline
      }

      const orderRes = await axios.post<ApiResponse<{
        orderId: string;
        amountPaise: number;
        currency: string;
      }>>("/api/payments/order", { amountPaise });

      const { orderId, currency } = orderRes.data.data!;
      const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

      setStatus("awaiting");

      const rzp = new window.Razorpay({
        key: keyId!,
        amount: amountPaise,
        currency,
        order_id: orderId,
        name: "GPUCloud",
        description: "Wallet Top-up",
        theme: { color: "#7c3aed" },
        handler: () => {
          startPolling(balanceBefore);
        },
        modal: {
          ondismiss: () => {
            // User closed without paying — reset quietly
            setStatus("idle");
            setStatusMsg("");
          },
        },
      });

      rzp.open();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const msg = err.response?.data?.message ?? "Failed to create order";
        setStatus("failed");
        setStatusMsg(msg);
        toast.error(msg);
      } else {
        logger.error({ err }, "[TopUpModal] unexpected error creating order");
        setStatus("failed");
        setStatusMsg("Something went wrong");
        toast.error("Something went wrong");
      }
    }
  }

  const isLocked = status === "creating" || status === "awaiting" || status === "confirming";
  const isDone = status === "done";
  const isFailed = status === "failed";

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
        <DialogContent className="w-[calc(100%-2rem)] border-zinc-800 bg-[#141418] text-zinc-50 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
              <Wallet className="h-4 w-4 text-[#65e6a4]" />
              Top Up Wallet
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 pt-2">
            {/* Preset amounts */}
            <div>
              <p className="mb-2.5 text-xs font-medium text-zinc-400">
                Select amount
              </p>
              <div className="grid grid-cols-4 gap-2">
                {PRESETS_PAISE.map((p) => (
                  <button
                    key={p}
                    disabled={isLocked}
                    onClick={() => { setSelectedPaise(p); setCustomInput(""); }}
                    className={`rounded-[10px] border py-2 text-sm font-medium tabular-nums transition-colors ${
                      selectedPaise === p && !customInput
                        ? "border-zinc-100 bg-zinc-100 font-semibold text-zinc-950"
                        : "border-zinc-800 bg-[#0c0c0e] text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
                    }`}
                  >
                    ₹{p / 100}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom amount */}
            <div>
              <p className="mb-2 text-xs font-medium text-zinc-400">
                Or enter custom amount (₹)
              </p>
              <Input
                type="number"
                placeholder="e.g. 250"
                value={customInput}
                disabled={isLocked}
                min={50}
                onChange={(e) => {
                  setCustomInput(e.target.value);
                  setSelectedPaise(0);
                }}
                className="rounded-[10px] border-zinc-800 bg-[#0c0c0e] text-zinc-100 placeholder:text-zinc-600"
              />
            </div>

            {/* Status feedback */}
            {statusMsg && (
              <p className={`rounded-[10px] border px-3 py-2 text-xs ${
                isDone
                  ? "border-[#65e6a4]/30 bg-[#65e6a4]/10 text-[#65e6a4]"
                  : isFailed
                  ? "border-red-500/30 bg-red-500/10 text-red-300"
                  : "border-zinc-700 bg-zinc-900 text-zinc-200"
              }`}>
                {statusMsg}
              </p>
            )}

            {/* Action */}
            <Button
              onClick={isDone ? handleClose : handleTopUp}
              disabled={isLocked}
              className="h-10 w-full rounded-[10px] bg-zinc-100 font-semibold text-zinc-950 hover:bg-zinc-200"
            >
              {status === "creating" || status === "awaiting" ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Opening checkout...</>
              ) : status === "confirming" ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Confirming payment...</>
              ) : isDone ? (
                "Close"
              ) : (
                `Pay ₹${(requestedPaise / 100).toFixed(0)}`
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
