import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, REPO_URL } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy notice · GetPaneled" };

// Keep this page in step with the code. Every statement here describes current behavior; update it when behavior changes.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy notice">
      <p>
        GetPaneled helps students practice research defenses. It handles unpublished research, recordings of your voice and
        your answers, so this page explains plainly what it stores, where, and who else receives it.
      </p>
      <p>
        GetPaneled runs in two ways. In the <strong>desktop app</strong>, everything is stored on your own computer. In the{" "}
        <strong>website version</strong>, someone (the “operator”) runs it on a server for other people. The sections below
        say which applies.
      </p>
      <p>
        You also choose a <strong>usage mode</strong>. In <strong>Standard Mode</strong> (the default until you choose),
        GetPaneled sends nothing to any AI provider: questions come from a built-in question bank and scores come from your
        own checklist. In <strong>AI-Enhanced Mode</strong>, text is sent to the AI provider, as described below, only when
        you start an AI action, such as ticking “analyze with AI”, starting an AI session, or validating your key.
      </p>

      <h2>What GetPaneled stores</h2>
      <ul>
        <li><strong>Your research:</strong> uploaded manuscripts (PDF or Word), the text extracted from them, slide decks, and the research profile the AI builds and you correct.</li>
        <li><strong>Practice data:</strong> defense sessions, the questions asked, your typed or dictated answers, feedback, scores and readiness reports, and the confidence rating you choose before a session.</li>
        <li><strong>Presentation recordings:</strong> audio is saved only if you tick the consent box when submitting, and you can delete it at any time. Transcripts you type or paste are saved with the presentation.</li>
        <li><strong>An action log</strong> of what happened and when (for example “project created” or “manuscript deleted”). It records the type of action and an internal ID, never the content.</li>
        <li><strong>Website version only:</strong> your email address, a hash of your password (bcrypt; the password itself is never stored), and hashed login session tokens.</li>
        <li><strong>Desktop app only:</strong> your mode and AI settings (provider and model) in a settings file. If you add an Anthropic API key, it is stored separately, encrypted by your operating system’s credential store (Windows DPAPI, macOS Keychain, or the Linux secret service). It is never shown again, written to logs, or sent anywhere except Anthropic. On Linux without a keyring, the app refuses to save a key.</li>
        <li><strong>An AI request log</strong> (AI-Enhanced Mode only): the type of request, provider, model, time, status and token counts reported by the provider. Never the content and never your key.</li>
      </ul>
      <p>
        GetPaneled does <strong>not</strong> collect analytics, advertising identifiers, crash reports or usage telemetry, and it
        has no marketing email.
      </p>

      <h2>Where it is stored and how it is protected</h2>
      <ul>
        <li>
          <strong>Desktop app:</strong> in a private database and folder on your computer (on Windows,{" "}
          <code>%APPDATA%\GetPaneled</code>). The developers of GetPaneled never receive it. The app’s built-in server only
          accepts connections from your own computer, and only from the app window. Files and the database are{" "}
          <strong>not encrypted by GetPaneled</strong>: they are protected by your computer account, so anyone who can sign in
          as you can read them, except the API key, which is encrypted. Use disk encryption (BitLocker or FileVault) if that matters to you.
        </li>
        <li>
          <strong>Website version:</strong> in the operator’s database and file storage. Uploaded files are kept outside the
          public web folder and served only to the account that owns them. The operator decides on hosting, encryption at rest
          and backups, and is responsible for them.
        </li>
      </ul>

      <h2>Who else receives your data</h2>
      <h3>The AI provider (Anthropic)</h3>
      <p>
        <strong>Only in AI-Enhanced Mode.</strong> To analyze your manuscript, ask questions and critique answers,
        GetPaneled sends text to Claude, an AI service run by Anthropic: extracted manuscript text, your research profile,
        slide text, presentation transcripts and your answers.{" "}
        <strong>Audio recordings and the original files are not sent.</strong> Switching to AI-Enhanced Mode doesn’t send
        anything by itself. Content is sent only when you start an AI action. Standard Mode never sends anything.
      </p>
      <ul>
        <li>
          <strong>With an API key</strong> (yours in the desktop app, the operator’s on the website), Anthropic handles the data
          under its commercial terms and privacy policy.
        </li>
        <li>
          <strong>With Claude Code</strong> (desktop app option), requests go through your own Claude account, under that
          account’s terms and data settings.
        </li>
      </ul>
      <p>
        Anthropic may process data in other countries, including the United States. Read{" "}
        <a href="https://www.anthropic.com/legal/privacy" target="_blank" rel="noreferrer">Anthropic’s privacy policy</a> for
        how it stores and uses what it receives. <strong>Remove participants’ names and other personal or confidential details
        from your manuscript before uploading</strong>, especially if your ethics approval or data-use agreements restrict
        sharing.
      </p>
      <h3>Your browser’s speech service (website version)</h3>
      <p>
        If you use live transcription or spoken answers in Chrome or Edge, your browser sends your microphone audio to its
        maker’s speech service (Google or Microsoft) to turn it into text. GetPaneled doesn’t control that service. This
        feature is turned off in the desktop app. Read-aloud uses your device’s built-in voices.
      </p>
      <p>GetPaneled doesn’t sell or rent your data and doesn’t share it with anyone else.</p>

      <h2>Cookies</h2>
      <ul>
        <li><strong>Website version:</strong> one cookie, <code>gp_session</code>, keeps you signed in for up to 14 days. It is strictly necessary for the site to work.</li>
        <li><strong>Desktop app:</strong> one cookie, <code>gp_desktop</code>, links the app window to its built-in server. It holds a random value that changes every time the app starts.</li>
      </ul>
      <p>There are no analytics, advertising or third-party cookies, so there is no cookie banner.</p>

      <h2>How long data is kept, and deleting it</h2>
      <ul>
        <li>Your data is kept until you delete it. You can delete any manuscript, recording, practice session, presentation or project from its page. Deleting removes the database records and the stored files.</li>
        <li><strong>Website version:</strong> Settings → Delete account removes your account, every project, file, recording, session and report. The action log keeps entries with the link to your account removed. Expired login sessions are cleared the next time you sign in. Copies in the operator’s backups, if any, follow the operator’s backup schedule.</li>
        <li><strong>Desktop app:</strong> uninstalling keeps your data so a reinstall can pick it up. To remove everything, delete the app-data folder shown in Settings.</li>
        <li>What Anthropic keeps, and for how long, is set by Anthropic’s policies, not by GetPaneled.</li>
        <li>GetPaneled has no one-click export yet. You can download the manuscripts you uploaded from each project page.</li>
      </ul>

      <h2>Your rights</h2>
      <p>
        Depending on where you live (for example under the Philippine Data Privacy Act of 2012, or the GDPR in Europe), you
        may have rights to access, correct, delete or object to the processing of your personal data. In the desktop app you
        control the data directly on your computer. On a website run by an operator, contact that operator. For data held by
        Anthropic, contact Anthropic.
      </p>

      <h2>Children</h2>
      <p>
        GetPaneled is meant for senior high school, college and graduate students preparing a research defense. It is not
        designed for children under 13. Students under 18 should use it with a parent’s, guardian’s or teacher’s permission.
        The AI provider’s terms may also set a minimum age.
      </p>

      <h2>If you run GetPaneled as a website</h2>
      <p>
        If you host GetPaneled for other people, you are the operator and are responsible for their data. Replace or extend
        this notice with your own: who you are, how to contact you, where you host, your legal basis for processing, your
        backup and retention practices, and how people can exercise their rights.
      </p>

      <h2>Changes and contact</h2>
      <p>
        When GetPaneled’s data handling changes, this page and its date are updated in the app and in the{" "}
        <a href={REPO_URL} target="_blank" rel="noreferrer">source repository</a>. For questions about the software, open an
        issue in the repository, and don’t include personal data there because issues are public. For a website run by
        someone else, contact its operator. See also the <Link href="/terms">Terms of use</Link>.
      </p>
    </LegalPage>
  );
}
