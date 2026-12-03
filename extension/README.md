# Conquer Apply (browser extension)

Fills the internship applications you pick in Conquer's **Apply for me**. It uses your Conquer answers and your resume, and writes each answer for that company and role. You check each application and submit it yourself. It never presses Submit.

It's built on [AutoInternship](https://github.com/pqthangv/AutoInternshipClaude) by Thang Phung (MIT, see `LICENSE-AutoInternship`). `autofill.js` is its form-filling engine, with one change: saved answers can say `{company}` and `{role}`. Files new for Conquer:
- `conquer-link.js`: receives your info, resume and job list from the Conquer page
- `background.js`: the apply queue
- `panel.js`: the review box shown on each application

## Install (Chrome or Edge on a computer)
1. Download `conquer-apply.zip` from Conquer (Saved → Apply for me) or from `beta/conquer-apply.zip` in this repo, then unzip it.
2. Go to `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `conquer-apply` folder.

## Where it fills
It fills applications on Greenhouse, Lever, Ashby, Workday, SmartRecruiters, Workable, iCIMS, Jobvite, BambooHR and Oracle. Other sites still open in order, and you fill them yourself.

## What it never does
- Submit an application
- Tick consent boxes
- Fill SSN, date of birth, bank details or passwords
- Answer demographic questions, unless you choose "Decline to answer" in Conquer

## Build and test
```bash
python3 scripts/build_extension.py          # dist/conquer-apply/ + zip (also copied to beta/)
python3 scripts/build_extension.py --test   # adds localhost, for tests only
xvfb-run -a python3 tests/test_apply_e2e.py shots   # end-to-end: Conquer → extension → mock form
```
