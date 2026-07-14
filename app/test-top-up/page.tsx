"use client";

import { useState } from "react";
import { toast } from "sonner";
import { topUpBalance } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, MinusCircle, PlusCircle } from "lucide-react";

export default function TestTopUpPage() {
  const [loading, setLoading] = useState(false);
  const [customTopUp, setCustomTopUp] = useState("");
  const [customConsume, setCustomConsume] = useState("");

  const handleAction = async (amountCents: number) => {
    setLoading(true);
    try {
      await topUpBalance(amountCents);
      toast.success(
        `Successfully ${amountCents > 0 ? "added" : "consumed"} ${Math.abs(amountCents)} cents`,
      );
    } catch (error: any) {
      toast.error(error.message || "Action failed");
    } finally {
      setLoading(false);
    }
  };

  const handleCustomTopUp = () => {
    const val = parseInt(customTopUp, 10);
    if (isNaN(val) || val <= 0) return toast.error("Enter a valid positive number");
    handleAction(val);
    setCustomTopUp("");
  };

  const handleCustomConsume = () => {
    const val = parseInt(customConsume, 10);
    if (isNaN(val) || val <= 0) return toast.error("Enter a valid positive number");
    handleAction(-val);
    setCustomConsume("");
  };

  return (
    <div className="container max-w-4xl py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Wallet className="w-8 h-8 text-violet-400" />
          Test Top-Up & Consumption
        </h1>
        <p className="text-white/50 mt-2">
          Use this page to manually adjust your balance for testing purposes.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Top Up Card */}
        <Card className="bg-white/5 border-white/10 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-green-400 flex items-center gap-2">
              <PlusCircle className="w-5 h-5" />
              Add Credits (Cents)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex gap-4 flex-wrap">
              {[5, 50, 100].map((val) => (
                <Button
                  key={`add-${val}`}
                  variant="outline"
                  disabled={loading}
                  onClick={() => handleAction(val)}
                  className="border-green-500/50 text-green-400 hover:bg-green-500/10 hover:text-green-300"
                >
                  +{val}
                </Button>
              ))}
            </div>

            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Custom amount (cents)..."
                value={customTopUp}
                onChange={(e) => setCustomTopUp(e.target.value)}
                className="bg-white/5 border-white/10"
              />
              <Button
                disabled={loading || !customTopUp}
                onClick={handleCustomTopUp}
                className="bg-green-600 hover:bg-green-500 text-white"
              >
                Add
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Consume Card */}
        <Card className="bg-white/5 border-white/10 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-red-400 flex items-center gap-2">
              <MinusCircle className="w-5 h-5" />
              Consume Credits (Cents)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex gap-4 flex-wrap">
              {[5, 50, 100].map((val) => (
                <Button
                  key={`sub-${val}`}
                  variant="outline"
                  disabled={loading}
                  onClick={() => handleAction(-val)}
                  className="border-red-500/50 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                >
                  -{val}
                </Button>
              ))}
            </div>

            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Custom amount (cents)..."
                value={customConsume}
                onChange={(e) => setCustomConsume(e.target.value)}
                className="bg-white/5 border-white/10"
              />
              <Button
                disabled={loading || !customConsume}
                onClick={handleCustomConsume}
                className="bg-red-600 hover:bg-red-500 text-white"
              >
                Consume
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
