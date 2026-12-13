import type { Metadata } from "next";
import NeasHumanoidPreview from "@/components/NeasHumanoidPreview";
import FreeVoiceAIWidget from "@/components/FreeVoiceAIWidget";
import "./humanoid.css";

export const metadata: Metadata = {
  title: "NEAS APEX Humanoid | Voice AI Assistant",
  description:
    "NEAS APEX Humanoid concept with an original static visual interface and the existing NEAS voice-enabled AI assistant.",
};

export default function HumanoidPage() {
  return (
    <>
      <NeasHumanoidPreview />
      <FreeVoiceAIWidget />
    </>
  );
}
