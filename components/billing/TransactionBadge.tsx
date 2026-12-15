import { Badge } from "@/components/ui/badge";

export default function renderTypeBadge(type: string) {
  switch (type) {
    case "topup":
      return (
        <Badge className="border-[#65e6a4]/30 bg-[#65e6a4]/10 text-[#65e6a4] hover:bg-[#65e6a4]/10">
          Top-up
        </Badge>
      );
    case "debit":
      return (
        <Badge className="border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-900">
          Debit
        </Badge>
      );
    case "refund":
      return (
        <Badge className="border-indigo-400/30 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/10">
          Refund
        </Badge>
      );
    case "pending":
      return (
        <Badge className="border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/10">
          Pending
        </Badge>
      );
    case "failed":
      return (
        <Badge className="border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/10">
          Failed
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="border-zinc-700 text-zinc-300">
          {type}
        </Badge>
      );
  }
}
