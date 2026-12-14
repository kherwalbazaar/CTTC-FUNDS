import type { Metadata } from "next";
import { WhyJoinView } from "@/components/WhyJoinView";

export const metadata: Metadata = {
  title: "Why Join CTTC FUNDS? | Membership Prospectus",
  description:
    "CTTC FUNDS — Together We Grow, Together We Prosper. Learn about collective savings, transparent records, lending opportunities, and interest sharing.",
};

export default function WhyJoinPage() {
  return <WhyJoinView />;
}
