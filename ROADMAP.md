# The Way — Roadmap

> **This is the guiding document for the project.** Every session starts here, and so does any
> session that has been compacted. Work goes stage by stage, item by item.

---

## How versions work

- **Each stage is a major version.** Stage 1 = **v1**, Stage 2 = **v2**, Stage 3 = **v3**.
- **Progress within a stage moves the number after the dot:** 1.0 → 1.1 → 1.2 → … 1.5 …
- **Finishing a stage and moving to the next one** moves the major version: v1.x → **2.0**.
- Every update gets a row in the **Version log** below.
- Each item in a stage is a **goal, not a solution**. It gets its own session (or a few). Solutions are worked out in that session. Claude doesn't propose them ahead of time unless asked.

**Current version: 1.0**

---

## Version log

| Version | Date | What changed |
|---|---|---|
| 1.0 | 2026-11-26 | First working build: intro (cross, logo, Isaiah 40:3), the Way (build with 8/12/16 h, destroy, scrollable 3D road history), cross → Rebuild → 7-minute prayer (Psalm 51:10) → gold restored road. |
| 1.0 | 2026-12-03 | Stage 0 done (app unchanged): code on GitHub at [AhriLover67/the-way](https://github.com/AhriLover67/the-way), live at **https://ahrilover67.github.io/the-way/**. |

---

## Stage 0 — Setup

- [x] **0-A · Claude + GitHub.** Can we keep coding the app in Claude while uploading all progress to GitHub as we go? If yes, set up coding in Claude with the app hosted on GitHub at the same time.
  - **Done 2026-12-03.** Repo: https://github.com/AhriLover67/the-way · Live app: https://ahrilover67.github.io/the-way/ (GitHub Pages, `main` branch, root folder). Every push to `main` updates the live app within a couple of minutes.

---

## Stage 1 — The complete app (v1.x)

**Goal:** a fully working app with every feature I envision, to help Christian men fight pornography and related addictions.

**Stage 1 is finished when all of the items below are done.**

### 1-A · Rework the tracking system
- [ ] Rework how building time is counted. From my notes: *"Revise the accounting system of building → start early at like 1 am and then the clock expires midday problem."*

### 1-B · Areas / Territories
The Way stays the main feature. Helpful features live in **areas**: in the clouds, or in huts and other structures that appear as you progress through the days.

- [ ] **1-B.1 · Common area** *(to be built much later in development; see Stage 3)*
  - A community board where users can share their experiences, or contact each other privately about what they're dealing with.
  - **Partners:** experienced men can leave their contact details in the Common Room, so anyone using the app can message them.
  - **The first Partner is me.** As the founder, and someone who has fought sexual impurity with varying success, I want to be there for kids and adults who want to reach out, be heard, or talk about what worries them.
- [ ] **1-B.2 · Wisdom area**
  - Useful links to books and websites that help users understand their problem better.
  - A link to the 12 Steps website.
  - A link to a PDF of *Every Young Man's Battle* by Stephen Arterburn, Fred Stoeker and Mike Yorkey (it helped me a lot).
  - **FAQ:** 20 common situations, each broken down by **Scripture**, **Knowledge of the Wise**, and **my synthesis**.
- [ ] **1-B.3 · Scripture area**
  - A simpler area: a small zone that, when tapped, opens a section of Bible verses about sexual purity.
  - Users can scroll the verses as reminders of what God teaches us about purity.
- [ ] **1-B.4 · Meditation area**
  - A room that works like the Rebuild prayer, but the verse meditation can be started at any time.
  - For the moment of temptation: instead of going to websites, the user hopefully comes to the app and meditates for at least 5 or 10 minutes to beat the urge.
  - Ideally, this room locks the phone so the user can't close the app.
- [ ] **1-B.5 · More areas** may be added later.

### 1-C · Music
- [ ] Pleasant music or choir songs throughout the app, and/or an option for users to play worship music during meditation or reading.

### 1-D · Polished visuals
- [ ] Bring the designs, graphics, text legibility, sound controls and all the small details up to a higher level.

### 1-E · Introductory conversation & survey
Before ever seeing the Way, the user meets God.

*Already in v1.0:* a cross appears, then "The Way" logo and the key verse, Isaiah 40:3: *"A voice cries: 'In the wilderness prepare the way of the Lord; make straight in the desert a highway for our God.'"*

- [ ] **The conversation.** The user is met with a kind conversation, something like:
  - *Do not fear.*
  - *You know why you are here.*
  - *Let me know what you struggle with…*
- [ ] **The survey.** Done **once**, the first time the app is opened. **No data is stored in the cloud, only locally on the person's device.**
  - **Q1 — What do you struggle with? Tell me in as much detail as possible.**
    A writing field where the user describes his problem (e.g. excessive masturbation) in his own words. The app should pick up key words and give the user **hidden labels**, so it can offer case-specific help later, once the app expands to other harmful behaviors.
  - **Q2 — Are you willing to be honest about tracking your progress?**
    - Yes → the app continues normally.
    - No → the app continues normally anyway.
    - This question exists to show the user that honesty is crucial here. The app can't control a person's behavior, which is why both answers lead to the next question and the normal app. **In the code, both buttons must lead to exactly the same result.**
  - **Q3 — Are you ready to team up and take over yourself?**
    - Yes is the only option. It gives access to the app and all its features.
- **Later use:** the survey answers will identify the problem the user is facing, so the app can decide which resources to show and which version of the app (by addiction) to load.

---

## Stage 2 — More addictions (v2.x)

**Goal:** help guys and girls who struggle with other sins, such as gluttony and anger.

Addictions to cover in Stage 2:
- [ ] **2-A · Overeating and excessive consumption**
- [ ] **2-B · Gambling and betting**
- [ ] **2-C · Anger management**

Each issue or addiction is tied to its own **version of the app**, which loads after the user completes the opening survey (the conversation between God and the user).

For **each** addiction:
- [ ] Research it thoroughly
- [ ] Rework and redesign the app for that audience
- [ ] Link the right knowledge and people in the Common area and the Wisdom area
- [ ] Match the Bible verses to the issue

*Stage 3 may add other issues; these are the most important ones for now.*

---

## Stage 3 — Connection (v3.x)

**Goal:** turn the app into a real, working app: hopefully downloadable, or a GitHub-hosted app with everything it needs.

- [ ] **3-A ·** Make all links work properly
- [ ] **3-B ·** Design a usable in-app announcement / messaging board
- [ ] **3-C ·** Everything that needs testing with multiple users
- [ ] **3-D ·** Possibly expand to other addictions or issues
