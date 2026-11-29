import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, REPO_URL } from "@/components/legal";

export const metadata: Metadata = { title: "Terms of use · GetPaneled" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use">
      <p>
        These terms cover your use of GetPaneled, both the desktop app and any website version. By using it you agree to
        them. If you don’t agree, don’t use GetPaneled.
      </p>

      <h2>What GetPaneled is, and what it is not</h2>
      <ul>
        <li>GetPaneled is a <strong>practice and learning tool</strong> for research defenses. It is free. It has no paid plans, subscriptions or in-app purchases.</li>
        <li>In AI-Enhanced Mode, questions, feedback and scores are <strong>AI-generated practice estimates</strong>. In Standard Mode, questions come from a built-in bank and scores come from your own or a reviewer’s checklist. Either way they are practice estimates. They can be wrong or incomplete, and they don’t predict or guarantee the result of your real defense. Your panel, adviser and institution decide what a successful defense is.</li>
        <li>Check anything important against your own manuscript and with your adviser before relying on it.</li>
      </ul>

      <h2>Who can use it</h2>
      <p>
        GetPaneled is meant for senior high school, college and graduate students. If you are under 18, use it only with a
        parent’s, guardian’s or teacher’s permission. You must also meet the minimum age in the AI provider’s terms.
      </p>

      <h2>Your content</h2>
      <ul>
        <li>You keep all rights to the manuscripts, slides, recordings and answers you add. GetPaneled claims no ownership of them.</li>
        <li>Only upload material you have the right to use. If your research includes other people’s personal data, follow your ethics approval, consent forms and applicable privacy law. Remove identifying details before uploading.</li>
        <li>Your content is processed as described in the <Link href="/privacy">Privacy notice</Link>, including being sent to the AI provider.</li>
      </ul>

      <h2>Academic integrity</h2>
      <p>
        Follow your institution’s rules on using AI. GetPaneled is designed for practice. Don’t present its generated feedback
        or model answers as your own work where your institution prohibits that.
      </p>

      <h2>The AI provider</h2>
      <p>
        AI features are optional (AI-Enhanced Mode); Standard Mode works without them. AI features use Claude, from Anthropic. When you connect your own API key or Claude Code account, your use is also
        governed by Anthropic’s terms and usage policy, and Anthropic bills you for usage under its own pricing. GetPaneled
        doesn’t control the provider’s availability, pricing or how it handles data.
      </p>

      <h2>Acceptable use</h2>
      <p>Don’t use GetPaneled to:</p>
      <ul>
        <li>upload content that is unlawful, or that you have no right to share;</li>
        <li>process other people’s personal data without a lawful basis;</li>
        <li>break the AI provider’s usage policy;</li>
        <li>attack, overload or try to get around the security of a website version, or access other people’s accounts.</li>
      </ul>
      <p>The operator of a website version may suspend accounts that break these rules.</p>

      <h2>The software</h2>
      <ul>
        <li>The source code is published at <a href={REPO_URL} target="_blank" rel="noreferrer">{REPO_URL.replace("https://", "")}</a>. The source code is licensed under the MIT License (see the LICENSE file), which lets you use, copy, modify and redistribute it. These terms cover using the app; the MIT License governs the code.</li>
        <li>The app includes open-source components under their own licenses. See <code>THIRD_PARTY_NOTICES.md</code> in the repository.</li>
        <li>Desktop installers aren’t code-signed, so Windows and macOS warn on first launch. Download them only from the repository’s Releases page.</li>
      </ul>

      <h2>No warranty, and limits of liability</h2>
      <p>
        GetPaneled is provided <strong>“as is”</strong>, without warranties of any kind, to the extent the law allows. It may
        have bugs, lose data or be unavailable. Keep your own copies of your manuscripts. To the extent the law allows, the
        developers aren’t liable for indirect or consequential losses arising from your use of GetPaneled, including academic
        outcomes. Nothing in these terms limits rights you have under consumer protection laws that can’t be waived.
      </p>

      <h2>Changes and contact</h2>
      <p>
        These terms may be updated. The date at the top changes when they are, and continuing to use GetPaneled after an
        update means you accept the new version. For questions, open an issue in the{" "}
        <a href={REPO_URL} target="_blank" rel="noreferrer">repository</a>. For a website run by someone else, contact its
        operator.
      </p>
    </LegalPage>
  );
}
