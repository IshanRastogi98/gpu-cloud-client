import { Suspense } from "react";
import ContentBox from "./ContentBox";

export default async function TestHostPage() {
  return (
    <div className="min-h-screen bg-[#0A0E12] px-6 py-12 sm:px-10">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="mb-10 flex items-baseline justify-between border-b border-white/10 pb-6">
          <div>
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-white">
              Test Host
            </h1>
            <p className="mt-1 font-mono text-xs text-white/40">
              node registry — live status
            </p>
          </div>
          {/* <Suspense
            fallback={
              <div className="font-mono text-sm text-white/70">loading...</div>
            }
          > */}
          {/* </Suspense> */}
        </div>
        <ContentBox />
      </div>
    </div>
  );
}
