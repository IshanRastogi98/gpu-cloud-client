import { Badge } from "../ui/badge";

export default function renderTypeBadge(type: string) {
  switch (type) {
    case "topup":
      return (
        <Badge className="border-emerald-500/50 text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/10">
          Top-up
        </Badge>
      );
    case "debit":
      return (
        <Badge className="border-blue-500/50 text-blue-400 bg-blue-500/10 hover:bg-blue-500/10">
          Debit
        </Badge>
      );
    case "refund":
      return (
        <Badge className="border-purple-500/50 text-purple-400 bg-purple-500/10 hover:bg-purple-500/10">
          Refund
        </Badge>
      );
    case "pending":
      return (
        <Badge className="border-amber-500/50 text-amber-400 bg-amber-500/10 hover:bg-amber-500/10">
          Pending
        </Badge>
      );
    case "failed":
      return (
        <Badge className="border-rose-500/50 text-rose-400 bg-rose-500/10 hover:bg-rose-500/10">
          Failed
        </Badge>
      );
    default:
      return <Badge variant="outline">{type}</Badge>;
  }
}
