import Link from "next/link";
import { Button } from "@/components/ui/button";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";

export default async function LandingPage() {
  const session = await auth();

  if (session?.user) {
    redirect("/instances");
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-violet-600/20 blur-[120px] rounded-full pointer-events-none" />

      <div className="z-10 text-center px-4 max-w-3xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-violet-300 text-sm font-medium mb-8">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
          </span>
          GPU Cloud is Live
        </div>

        <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-white mb-6">
          High-performance <br />
          <span className="text-transparent bg-clip-text bg-linear-to-r from-violet-400 to-fuchsia-500">
            GPU Compute
          </span>
        </h1>

        <p className="text-lg md:text-xl text-white/60 mb-10 max-w-2xl mx-auto leading-relaxed">
          Rent on-demand RTX 4090s and A100s for AI training, rendering, and
          complex processing. Secure, scalable, and instant.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link href="/auth/login" className="w-full sm:w-auto">
            <Button
              size="lg"
              className="w-full bg-violet-600 hover:bg-violet-500 text-white font-semibold px-8 py-6 rounded-xl text-lg transition-all"
            >
              Start Rendering
            </Button>
          </Link>
          <Link href="/auth/register" className="w-full sm:w-auto">
            <Button
              size="lg"
              variant="outline"
              className="w-full bg-transparent border-white/10 hover:bg-white/5 text-white px-8 py-6 rounded-xl text-lg transition-all"
            >
              Create Account
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
