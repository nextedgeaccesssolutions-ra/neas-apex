import type { Metadata } from "next";
import NeasHumanoidPreview from "@/components/NeasHumanoidPreview";
import "./humanoid.css";

export const metadata: Metadata = { title: "NEAS Sentinel | Humanoid Lab", description: "An original static humanoid interface concept for NEAS APEX engineering intelligence." };
export default function HumanoidPage() { return <NeasHumanoidPreview />; }
