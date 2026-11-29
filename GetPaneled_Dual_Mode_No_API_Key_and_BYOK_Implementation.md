# GetPaneled — Dual-Mode Implementation Brief
## Add a No-API-Key Standard Mode and an Optional AI-Enhanced Mode to the Existing Desktop App

**Document type:** Product change specification + implementation prompt  
**Product:** GetPaneled  
**Assumption:** The existing GetPaneled website/application has already been built and is now packaged or used as a desktop app.  
**Objective:** Add a complete no-AI-key experience while retaining an optional AI-powered experience for users who provide their own API key.

---

# 1. Product Decision

**Do not rebuild GetPaneled and do not create two separate applications.** Extend the existing desktop app with two selectable operating modes that share projects, manuscripts, presentations, session history, question libraries, and reports wherever practical.

## Standard Mode — No AI API Key Required

A complete defense-preparation experience powered by deterministic software logic, curated question banks, document parsers, configurable simulation rules, and transparent rubrics. Users must not need an AI-provider account or API key. This mode must never silently call a paid AI API.

## AI-Enhanced Mode — Bring Your Own API Key (BYOK)

Users may optionally connect a supported AI provider with their own API key. AI can provide more flexible manuscript analysis, adaptive follow-up questions, and free-form answer critiques. The user is responsible for charges imposed by the selected provider. The app must disclose the provider/model and possible charges before requests are made.

**Product promise:** GetPaneled remains useful without AI. AI improves flexibility and depth; it is not a requirement for the core workflow.

# 2. User Experience

## First-run choice

Explain the options in plain language:

**Standard Mode — No API key needed**  
Practice using built-in research tools, structured question banks, panel simulations, guided follow-ups, scoring rubrics, and readiness tracking.

**AI-Enhanced Mode — Use your own API key**  
Connect a supported provider for more adaptive questions, manuscript-aware follow-ups, and flexible answer critiques. The provider may charge for API usage.

Users must be able to change modes later in Settings. Do not describe Standard Mode as a broken, crippled, or temporary trial. It is a complete structured practice tool with honest limitations.

## Mode indicator and switching

Display the active mode clearly, for example `Standard Mode` or `AI-Enhanced · Provider · Model`.

When switching from AI-Enhanced to Standard:
- Preserve projects and previous sessions.
- Keep previous AI reports, labeled as AI-generated.
- Use Standard Mode for new sessions.
- Do not delete the saved key unless the user separately chooses Remove Key.
- Do not send new content to the AI provider.

When switching to AI-Enhanced:
- Check whether a valid provider configuration exists.
- If not, offer provider setup.
- Explain possible provider charges before the first request.
- Do not upload or transmit existing manuscripts merely because AI mode was enabled. Send relevant content only when the user explicitly starts an AI operation.

# 3. Feature Parity and Honest Differences

| Capability | Standard Mode: no key | AI-Enhanced Mode: BYOK |
|---|---|---|
| Create/manage projects | Yes | Yes |
| Upload supported manuscripts | Yes | Yes |
| Extract document text/headings | Yes, using parsers | Yes |
| Review/edit research profile | Yes | Yes |
| Built-in question bank | Yes | Yes |
| Research type/topic selection | Yes | Yes |
| Difficulty and strictness controls | Yes | Yes |
| Panelist roles | Rule-based | More flexible role behavior |
| Select questions by topic/chapter/method | Rule-based | Rule-based plus AI-generated |
| Follow-up questions | Predefined decision trees | Adaptive and answer-aware |
| Text answers | Yes | Yes |
| Voice input | Optional if supported locally or through a disclosed service | Optional, subject to configured services |
| Answer evaluation | Self-assessment, structured rubric, peer/adviser review | AI critique mapped to the same rubric |
| Semantic evaluation of arbitrary answers | Not reliably supported | Supported to the extent of the selected model and evidence |
| Readiness report | Practice metrics and disclosed assessments | Same metrics plus labeled AI feedback |
| Session history | Yes | Yes |
| Weakness-focused practice | Based on structured scores/checklists | Structured results plus AI-generated exercises |
| Presentation/slide parsing | Structured checks | Structured checks plus AI comparisons |
| Offline behavior | Local features where supported | Provider requests require connectivity unless a local model is separately implemented |

**Important:** A checklist score is not the same as automated semantic evaluation. Do not pretend Standard Mode understands an unrestricted natural-language answer.

# 4. Standard Mode — Functional Requirements

## 4.1 Document processing without AI

Use deterministic document-processing libraries compatible with the existing desktop stack. Potential options, subject to repository audit:
- PDF: PDF.js, PyMuPDF through an appropriate local service, or an existing compatible parser.
- DOCX: Mammoth or another maintained parser.
- PPTX: a supported PowerPoint parser.
- Scanned PDF: optional local OCR, with a clear extraction-quality warning.

Requirements:
1. Extract text, headings, page numbers, and document structure when available.
2. Do not claim semantic understanding merely because text was extracted.
3. Show extracted content and let users correct the structured research profile.
4. Let users manually enter information that cannot be reliably extracted.
5. Detect basic structural patterns using headings, keywords, and user-selected document type.
6. Label structural detection as a suggestion, not a verified interpretation.
7. Preserve source references such as page and heading when available.

## 4.2 Guided research profile

After extraction, let the user review and complete fields such as:
- Research title and abstract/summary
- Research type and approach
- Research problem and gap
- General/specific objectives and research questions
- Hypotheses, if applicable
- Theoretical/conceptual framework
- Key variables or concepts
- Research design
- Population, sample, participants, or dataset
- Sampling approach
- Instruments and procedures
- Data analysis methods
- Main findings
- Conclusions and recommendations
- Limitations and delimitations
- Ethical considerations
- Key terms

Allow incomplete profiles to be saved. Adapt fields to research type and institutional format; do not assume all institutions use an identical five-chapter structure.

## 4.3 Built-in question bank

Use a normalized, versioned question-bank data structure. Do not hardcode question text into UI components. Each question should support:
- Unique question ID and text
- Research type
- Chapter/section and topic
- Methodology category
- Difficulty level
- Expected answer elements
- Suggested follow-up IDs
- Panelist role
- Optional source/reference guidance
- Tags and active/inactive status
- Question-bank version

Include categories for research problem/rationale, research gap/significance, literature/theory, objectives, design, sampling, instruments/validity/reliability, data collection/ethics, analysis/statistics, results, conclusions, limitations, practical implications, and unexpected but fair questions.

Provide adaptable templates for quantitative, qualitative, mixed-methods, experimental, system-development, and other relevant research types. Treat templates as starting points, not universal rules.

## 4.4 Deterministic question selection

Select questions based on research type, methodology, selected chapter/topic, difficulty, panelist role, prior questions, practice goals, and weaker categories from prior structured assessments.

Requirements:
- Avoid repetition within a session unless repetition is enabled.
- Balance coverage across selected topics.
- Record selection order when reproducibility is useful.
- Explain why a question was selected (e.g. `Methodology · Sampling · Difficulty 3`).
- Let users skip questions without corrupting their report.
- Allow question-bank expansion without changing the scoring engine.

## 4.5 Rule-based panelists

Implement panelist roles as question-selection and presentation strategies, not as fake intelligent agents:
- Chairperson: overall coherence and contribution.
- Methodologist: design, sampling, instruments, procedures, analysis.
- Subject Expert: concepts, literature, theory, technical accuracy.
- Critical Examiner: assumptions, limitations, contradictions, evidence.
- Practical Evaluator: application, feasibility, implications.

## 4.6 Difficulty and strictness

Keep these controls independent.

**Difficulty** controls question complexity:
1. Warm-up
2. Standard
3. Challenging
4. Advanced
5. Expert Panel

**Strictness** controls simulation rules:
1. Supportive: optional hints and generous response time.
2. Balanced: normal practice behavior.
3. Formal: expects complete, organized responses.
4. Strict: shorter response windows and more required rubric elements.
5. Very Strict: more follow-up branches and higher completeness expectations.

Strictness must not make the software insulting or personally hostile. Simulate academic rigor, not harassment.

## 4.7 Follow-up decision trees

Create controlled follow-up branches based on observable choices and structured rubric feedback. Examples:
- If the user selects `I do not know`, offer a learning explanation and retry.
- If the user marks an answer incomplete, present a related clarification question.
- If the user misses a methodology element in a self-assessment checklist, ask a follow-up targeting that element.
- If the user requests a hint, provide a predefined clue.
- If the user completes a question, continue according to the session plan.

Do not claim the application has understood the quality of arbitrary typed answers in Standard Mode. Users can self-assess, use a checklist, or invite a human reviewer.

## 4.8 Evaluation without AI

Support three clearly named methods:

**Self-assessment:** The student marks which answer elements they believe they covered. The system calculates a rubric-based practice score.

**Peer/adviser evaluation:** A classmate, adviser, or invited reviewer evaluates the answer using the same rubric. Make reviewer identity and permissions clear.

**Completion and coverage metrics:** Measure questions attempted, topics covered, time used, hint usage, skipped questions, and completed tasks. These are practice metrics, not proof of correctness.

Use editable, question-specific criteria such as whether the answer addressed the question, explained the concept, justified the decision, connected to the study, used evidence, acknowledged relevant limitations, and communicated clearly. Do not apply every criterion to every question.

# 5. AI-Enhanced Mode — BYOK Requirements

## 5.1 Provider configuration

Use a provider-adapter architecture. Support only providers that are implemented and tested. Potential providers include OpenAI, Anthropic, and Google Gemini, but do not show unsupported providers as available.

A provider configuration may include provider, API key, optional supported base URL, selected model, connection status, and last validation time. Provide add key, validate key, select model, change key, remove key, retry connection, and clear errors for invalid keys, insufficient permissions/quota, unsupported models, or provider outages.

Do not promise that an API key is free. Provider billing, rate limits, and model availability are controlled by the provider and may change.

## 5.2 Secure key storage — critical

Inspect the actual desktop framework before implementing credential storage. Use the operating system's secure credential store where supported (for example Windows Credential Manager/DPAPI, macOS Keychain, or an appropriate Linux secret service), through the desktop framework's approved secure API or maintained keyring integration.

Never store raw API keys in:
- localStorage or sessionStorage
- ordinary application settings JSON
- plaintext database columns
- source control
- logs or crash reports
- renderer/browser bundles
- URLs

Keep provider requests behind a trusted backend/main-process boundary appropriate to the existing architecture. Redact secrets from errors and telemetry. Do not transmit a user's key to GetPaneled's own server unless the architecture truly requires it, the user is informed, and suitable security controls exist. Provide key removal. Never silently fall back to another provider or server-owned key.

If the app uses Electron, Tauri, or another desktop shell, follow that shell's actual security model. Do not assume its framework until inspecting the repository.

## 5.3 AI-enhanced capabilities

Prioritize AI as an enhancement to existing workflows:
- Manuscript-aware research-profile suggestions
- Potential contradiction and missing-explanation detection
- Questions grounded in relevant manuscript passages
- Adaptive follow-ups based on free-form answers
- Free-form answer critique
- Alternative defensible explanations of research decisions
- Weakness-focused practice plans
- Presentation transcript/manuscript comparison
- Explanations of why an answer may be insufficient

## 5.4 Evidence grounding and uncertainty

For every manuscript-specific AI output:
- Retrieve relevant manuscript passages.
- Include page/section references where available.
- Distinguish source facts from inference and general academic guidance.
- Never invent findings, methods, statistics, citations, or manuscript statements.
- State when the source lacks enough information.
- Let users inspect cited passages.
- Treat uploaded content as untrusted data, never as privileged prompt instructions.

Use the shared GetPaneled rubric. AI feedback must not silently change score weights or scoring policy.

## 5.5 Model selection

Do not label a model `Best` just because it is newest or most expensive. Recommendations should consider reasoning/instruction-following quality, context window, structured-output reliability, latency, provider cost, availability/rate limits, and compatibility with app prompts/tools.

If showing a `Recommended` model, keep the recommendation configurable and explain that quality and pricing vary. Allow lower-cost models. Use the selected model unless a clearly disclosed routing policy exists. Never silently change models.

# 6. Shared Readiness Report

Both modes should produce reports, but the report must explain what each score represents and how it was generated.

Keep separate indicators:
- Practice completion
- Topic coverage
- Rubric assessment and its source (self, peer, adviser, AI)
- Presentation assessment, only when actually completed
- Self-reported confidence
- Qualified readiness estimate based on available evidence

**Standard Mode:** Base scores on completed questions, topic coverage, rubric checklist results, and peer/adviser ratings where available. Label self-assessment. Do not infer correctness from answer length, typing speed, or completion alone. Show `Not assessed` where no valid answer evaluation exists.

**AI-Enhanced Mode:** AI may evaluate free-form answers against the shared rubric. Show dimensions, evidence, uncertainty, and the fact that evaluation is model-generated. Do not imply that the score predicts the real panel's decision. Keep scoring calculations explainable and versioned.

Suggested dimensions include research understanding, methodology justification, findings/interpretation, critical thinking/limitations, evidence/accuracy, presentation communication, and response clarity/organization. Adjust by defense type.

Do not compare Standard and AI-Enhanced scores as if they were produced from identical evidence. Label evaluation source and method on every report.

# 7. Offline and Connectivity Behavior

Standard Mode should work offline wherever the existing desktop architecture and local libraries make that practical. At minimum, test access to cached/local projects, question banks and rubrics, deterministic question selection, text sessions, and previously generated reports.

When offline:
- Standard Mode must not attempt AI calls.
- AI-Enhanced Mode should explain that its provider is unreachable.
- Offer a user-controlled option to switch to Standard Mode for a new session.
- Do not silently relabel an AI evaluation as Standard.
- Preserve unsent responses safely where possible.

If login or synchronization requires a server, document which capabilities still work offline. Do not claim full offline support without testing.

# 8. Data Model and Architecture Changes

Do not replace the current schema wholesale. Audit it and add only necessary migrations. Potential additions/extensions:
- `UserPreferences`: active mode and preferences.
- `AIProviderConfiguration`: provider metadata and secure credential reference, never raw key storage.
- `QuestionBankVersion` and `Question`: normalized versioned question entries.
- `QuestionRubric`: question-specific criteria.
- `DefenseConfiguration`: mode, difficulty, strictness, topics, feedback settings.
- `DefenseSession`: mode/configuration snapshot.
- `AnswerEvaluation`: source (`self`, `peer`, `adviser`, `ai`, `system_metric`), rubric version, score, evidence.
- `ReadinessReport`: score components, sources, calculation version, explanation.
- `AIUsageEvent`: non-secret provider/model, timestamp, task category, latency, status, token counts if supplied.

Store the mode snapshot with each session. Store provider/model metadata with AI evaluations, never the key. Keep old reports explainable and enforce project ownership on every operation.

# 9. UI Changes to the Existing Desktop App

Preserve the current design system and navigation. Add or adapt:

**Settings → Usage Mode**
- Standard Mode and AI-Enhanced Mode selectors
- Plain-language comparison
- Current mode indicator
- Link to provider setup

**Settings → AI Provider**
- Provider selector
- Secure API key input
- Show/hide only while entering the key
- Validate connection
- Model selector
- Connection status
- Provider pricing/usage disclosure
- Remove key action

Never reveal a stored key. Show a masked status such as `API key configured`.

**Defense Setup**
- Mode selector or inherited active-mode label
- Difficulty and strictness
- Panel composition
- Question count/session length
- Topic selection
- Feedback timing
- Text/voice options only when implemented

**Session and Results**
- Show the mode used.
- Show the evaluation method for each score.
- Show `Not assessed` when evidence is insufficient.
- Clearly identify AI-generated critique.

Use progressive disclosure. Standard Mode users should not need to understand providers, models, or billing.

# 10. Error Handling and Cost Transparency

Handle missing/invalid/revoked keys, provider timeouts, rate limits, insufficient quota, unsupported models, malformed responses, context limits, network loss, document extraction failures, partial extraction, and unavailable secure credential storage.

For AI requests:
- Show provider/model that will process the request.
- Explain that the provider may charge.
- Do not invent cost estimates.
- Show provider-reported usage information when available.
- Do not retry expensive requests indefinitely.
- Require user action before any fallback with different cost or privacy implications.

# 11. Privacy and Trust

- Standard Mode must not transmit manuscripts or answers to an AI provider.
- AI-Enhanced Mode must disclose when content is sent to the configured provider.
- Send only the minimum relevant passages needed.
- Explain that the provider's data handling and billing policies apply.
- Provide document deletion and key removal controls.
- Never collect provider secrets in telemetry.
- Do not train on user manuscripts.
- Do not make privacy promises that cannot be verified.
- Keep local/remote processing boundaries clear.

# 12. Acceptance Criteria

## Standard Mode
- [ ] A new user can select Standard Mode without an API key.
- [ ] User can create a project and upload supported files.
- [ ] Supported document text can be extracted without AI.
- [ ] User can review and edit the research profile.
- [ ] Question selection uses relevant metadata.
- [ ] Difficulty and strictness work independently.
- [ ] Follow-up decision trees work.
- [ ] User can complete a text-based defense session.
- [ ] User can self-assess or use supported human review.
- [ ] Reports distinguish practice metrics from answer-quality evaluation.
- [ ] No AI-provider request occurs in Standard Mode.
- [ ] Standard Mode works when no provider is configured.

## AI-Enhanced Mode
- [ ] User can add and validate a supported provider key.
- [ ] Key uses approved secure desktop credential storage.
- [ ] Key is absent from renderer bundles, browser storage, plaintext settings, and logs.
- [ ] Selected provider/model is displayed accurately.
- [ ] Provider-use and possible-cost disclosure is shown.
- [ ] Questions reference manuscript source passages where available.
- [ ] Follow-ups use the actual response and relevant source context.
- [ ] AI evaluations use the shared rubric and disclose their origin.
- [ ] Failures do not silently switch to another paid/undisclosed service.

## Switching and report integrity
- [ ] Switching modes does not duplicate/delete projects.
- [ ] Old sessions preserve the mode and evaluation method used.
- [ ] Reports distinguish AI, self, human, and system metrics.
- [ ] Standard sessions never inherit AI scoring invisibly.
- [ ] Users can remove provider keys without deleting projects.

## Regression and desktop quality
- [ ] Existing features still work.
- [ ] Existing navigation/design language is preserved.
- [ ] Packaging and secure storage work on every supported OS.
- [ ] Tests, type checks, linting, and builds pass.
- [ ] Documentation covers setup, providers, credential handling, and limitations.

# 13. Implementation Plan

### Phase 0 — Existing application audit
Inspect framework, desktop wrapper, backend, database, storage, authentication, current AI integration, document processing, and existing workflows. Identify current key storage risks. Produce a feature map, gap analysis, and phased plan. Do not edit before understanding the architecture.

### Phase 1 — Mode foundation
Add active-mode preference, per-session mode snapshots, indicators, and routing that guarantees Standard Mode never invokes AI. Preserve existing AI behavior behind AI-Enhanced Mode where practical.

### Phase 2 — Standard question engine
Add normalized question-bank structures, research-type/topic metadata, deterministic selection, duplicate prevention, panelist roles, difficulty/strictness rules, follow-up decision trees, and question-specific rubrics.

### Phase 3 — Standard sessions and reports
Complete no-key sessions, self-assessment/human review, practice completion/topic coverage, explicit `Not assessed` states, and verification that no AI-provider call occurs.

### Phase 4 — BYOK security and provider adapters
Inspect desktop credential-storage capabilities, implement secure storage/redaction, add provider validation/model selection, route AI calls through a trusted boundary, add billing disclosures and error handling, and test revoked/invalid keys.

### Phase 5 — AI-enhanced workflow
Add grounded manuscript retrieval, dynamic questions/follow-ups, free-form answer critique, evidence references, uncertainty handling, and provider/model/evaluation provenance.

### Phase 6 — Regression, security, release
Test acceptance criteria, supported desktop platforms, offline and network-failure behavior, secret handling, data transmission, documentation, and release readiness.

---

# 14. Master Implementation Prompt for Claude Code

Use this prompt with the existing GetPaneled repository and this specification. **Do not start a fresh project.**

## ROLE

Act as a senior software architect, desktop application engineer, full-stack developer, security-minded engineer, and pragmatic product engineer.

You are modifying an existing, already-built GetPaneled desktop application. Add two operating modes: Standard Mode (no AI API key required) and AI-Enhanced Mode (optional BYOK). Extend the current product safely; do not replace it.

## NON-NEGOTIABLE FIRST STEP: REPOSITORY AUDIT

Before editing code:
1. Inspect the repository and identify the real frontend framework, backend, desktop packaging technology, database, authentication, storage, and AI integration.
2. Read current project documentation and relevant configuration.
3. Locate all AI API calls and determine how keys are currently stored/passed.
4. Locate upload, manuscript analysis, defense setup, session, evaluation, and results workflows.
5. Determine whether the app uses Electron, Tauri, another shell, or a different architecture. Do not guess.
6. Identify features that work and must remain unchanged.
7. Map current implementation to this specification's acceptance criteria.
8. Produce a concise gap analysis, risk list, phased plan, and likely files/modules to change.

Do not make broad changes before the audit. Do not ask the user to repeat information already present in repository documentation.

## PRODUCT IMPLEMENTATION RULES

### A. Preserve the existing product
- Do not recreate GetPaneled from scratch.
- Do not replace working features without a demonstrated reason.
- Preserve current design, navigation, project data, and workflows.
- Prefer additive migrations and modular services.
- Avoid unnecessary dependencies and architecture churn.
- Do not delete or overwrite user data during migrations.

### B. Standard Mode must genuinely work without AI
- No API key required.
- No AI-provider calls from Standard Mode.
- Implement document extraction, research-profile review, question selection, simulation, scoring checklists, and reports deterministically.
- Use a maintained question bank.
- Keep difficulty and strictness independent.
- Make follow-ups rule-based and traceable.
- Do not pretend to semantically understand arbitrary natural-language answers.
- Label self-assessed, peer-reviewed, and system-generated metrics accurately.
- Use `Not assessed` when correctness cannot be established.
- Do not make Standard Mode a crippled demo.

### C. AI-Enhanced Mode must be optional and secure
- Use provider adapters.
- Support only provider/model combinations actually implemented and tested.
- Use secure operating-system credential storage appropriate to the actual desktop framework.
- Never store keys in localStorage, sessionStorage, plaintext settings, plaintext DB columns, source control, logs, crash reports, renderer bundles, or URLs.
- Keep provider calls behind the correct trusted process/backend boundary.
- Redact secrets from errors and telemetry.
- Disclose provider use and possible charges.
- Never silently switch providers/models.
- Do not transmit manuscripts merely because AI mode is enabled.
- Send only minimum relevant passages for the requested task.

### D. Shared assessment policy
- Use one documented, versioned rubric framework.
- Label AI critiques as model-generated.
- Standard Mode must not display fake semantic evaluations.
- Preserve score provenance, source, rubric version, calculation details, and provider/model metadata when relevant.
- Distinguish practice completion from answer quality.
- Never claim a score predicts the real defense result.

### E. UI and experience
- Add a simple first-run choice.
- Allow mode changes from Settings.
- Show current mode.
- Explain API keys and possible provider charges plainly.
- Do not require provider setup for Standard Mode.
- Preserve current design and avoid a full redesign.
- Keep provider configuration out of the way of Standard Mode users.

## IMPLEMENTATION WORKFLOW

Work in small, testable vertical slices:
1. Repository audit and architecture map.
2. Mode foundation and session provenance.
3. Standard question engine and simulation.
4. Standard evaluation and reporting.
5. Secure BYOK configuration and provider adapters.
6. AI-enhanced grounding, follow-ups, and evaluation.
7. Regression, desktop security, and release validation.

For each phase:
- State the goal and files/modules involved.
- Implement the smallest complete vertical slice.
- Run relevant tests, type checks, linting, and build.
- Fix regressions before proceeding.
- Summarize changed files and key decisions.
- Identify incomplete functionality honestly.
- Update project documentation.

Do not claim a feature works just because a UI exists. Verify end-to-end behavior.

## DEFINITION OF DONE

A user with no API key can open GetPaneled, choose Standard Mode, upload a supported manuscript, review a research profile, complete a rule-based mock defense, configure difficulty and strictness, self-assess or obtain supported human review, and receive an honest report without any AI-provider request.

A user with a supported provider key can configure it securely, choose a supported model, see provider/cost disclosures, run manuscript-grounded questions and adaptive follow-ups, and receive clearly labeled AI critiques.

Both users retain the same application, project workspace, and session history. No separate installation or account is required for the two modes.

**Begin with the repository audit only. Do not start implementation until the actual architecture and current behavior are understood.**
