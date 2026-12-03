# Apply for me: design (approved by Claudio in chat, Dec 2 2026)

## Why
Claudio wants no typing step when applying. A person picks which saved jobs to apply to. Conquer fills each application from that person's intro answers and the files they uploaded, tailored to the company and role. Then the person checks every application before it goes out.

## Goals
- The person's answers and files are the only source for every blank. Nothing is typed twice.
- Pick jobs → check your info once → Conquer opens and fills each application → you check each one and submit.
- Every application gets a status (filled, submitted or skipped) that shows up in Conquer's tracker.

## Non-goals and anti-goals
- **Never submits on its own.** The person always presses submit.
- **No passwords.** It never handles passwords or sign-ins.
- **No sensitive IDs.** It never fills SSN, date of birth or bank details. The fork keeps the original code's SENSITIVE rule.
- **No mass-applying to jobs the person didn't pick.**
- **No AI service connected yet.** Free-text answers are templates built from the person's own info, marked for review. AI-written answers come later as a Pro feature.

## Constraint
Browsers don't let one site fill forms on another. The filling therefore lives in a browser extension, and Conquer only holds the info, the queue and the statuses. Extensions don't run on phone browsers, so filling needs a computer. Picking and tracking still work on a phone.

## Approaches considered
- **A.** The original extension, with Conquer only opening links. Rejected: the person types their profile a second time.
- **B (chosen).** "Conquer Apply", a fork of AutoInternship (MIT) that gets its profile and resume from Conquer and runs Conquer's queue.
- **C.** A bookmarklet with the info baked in. Rejected: it can't run a queue, breaks on sites with strict security rules, and gets unwieldy with a resume file.

## Design
- **Extension (`extension/`):**
  - Reuses AutoInternship's `autofill.js` (the form-filling engine).
  - New `conquer-link.js` content script on Conquer's GitHub Pages site:
    - Receives `{profile, resume}` from the page and saves them in the extension's storage.
    - Receives the queue.
    - Sends statuses back to the page.
  - The background opens each queued application and fills it once it has loaded. That includes each step of multi-step forms.
  - It shows a review panel on the page with these buttons:
    - Fill again
    - I submitted it
    - Skip
    - Next application
  - Saved answers can contain `{company}` and `{role}`, which are replaced per job.
- **Conquer (`beta/`):**
  - The `docs.js` file scan also pulls contact info from the resume: email, phone, LinkedIn, GitHub, website, GPA and last name.
  - "Application info" in Settings is prefilled from the intro and the resume. It adds the few things only the person can answer: work authorization, sponsorship, and the optional demographic answers (left blank by default).
  - "Apply for me" in Saved has four steps:
    1. Pick jobs. Each one is labeled "fills automatically" or "you'll fill this one".
    2. Check your info.
    3. Read the drafted answers.
    4. Start.
  - After that, a "Check each application" list shows live statuses, and Submitted updates the tracker.
  - Inside the Claude artifact, the extension can't reach the page. Step 4 points to the GitHub version on a computer.

## Left to the builder
Field mapping details, panel styling (Conquer navy/yellow), and the test fixtures.
