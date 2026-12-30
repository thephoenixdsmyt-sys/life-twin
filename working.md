# Life Twin AI | How it works and how to demonstrate it

**Project guide · 18 December 2026**

Life Twin AI is a student planning and learning application. It builds a personal record from what a student plans, what they actually do and what they find difficult. A student can ask for a learning roadmap, schedule the work, practise, review mistakes and adjust the next session.

**The problem it solves** is the gap between intentions and daily decisions. A student may have a roadmap in a chat, a timetable in a notebook and scores in a quiz app. When they miss a session, none of those sources alone tells them how much work remains or whether it still fits. Life Twin connects those steps in one workspace.

**The central demonstration** is a student with 15 minutes a day for three days. Show how the app turns that 45-minute limit into a plan, records partial progress and recalculates the work left. The time calculations are verifiable even when the AI writes a different lesson each time.

[Run locally](#run-locally) · [Live demonstration](#live-demonstration) · [Feature guide](#feature-guide) · [Architecture](#architecture) · [NVIDIA integration](#nvidia-integration) · [Dataset](#dataset) · [Training and results](#training-and-results) · [Logs and reproduction](#logs-and-reproduction) · [Troubleshooting](#troubleshooting)

![Life Twin AI desktop dashboard](reports/life-twin-dashboard.png)

[Mobile preview](reports/life-twin-mobile.png) · [Quiz preview](reports/life-twin-quiz.png)

## Run locally

Use PowerShell in the project root. Python 3.10 and Node.js 22.12+ with npm are suitable for this checkout. The trained files already exist in [models](models/). You can demonstrate the application without retraining.

### First-time setup

Skip installation if the project environment is already prepared. Use a virtual environment for a clean installation.

```powershell
Set-Location 'A:\Vcretix Technology\life twin ai'
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Push-Location frontend
npm.cmd ci
Pop-Location
```

Keep existing environment files. On a fresh checkout, copy [.env.example](.env.example) to `.env` only if it does not exist. For live coaching, set these values in the **root** environment file. Replace the placeholder privately.

```dotenv
LOCAL_JOURNAL_COACH=1
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
NVIDIA_MODEL=nvidia/nemotron-3.5-bolt-e4b
NVIDIA_API_KEY=<your-private-key>
```

Keep the NVIDIA key on the server. Never put it in a `VITE_` variable, slide, screenshot, repository or browser request. Rotate any key previously shared in chat. Restart the API after updating the file.

### Start the application

**Terminal 1** runs the API from the project root. If using the virtual environment above, replace `python` with `.\.venv\Scripts\python.exe`.

```powershell
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2** runs the frontend from the same project root.

```powershell
Set-Location frontend
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

1. Open [Life Twin AI](http://127.0.0.1:5173/). Use the same browser profile, host and port each time to see the same local data.
2. Check [interactive API documentation](http://127.0.0.1:8000/docs) and [journal coach status](http://127.0.0.1:8000/api/journal/coach/status). A configured status confirms settings are present. Ask a short question to verify actual NVIDIA connectivity.
3. For a clean presentation, use a separate browser profile. Avoid deleting personal records. A private window loses its local data when closed.
4. Stop both processes with Ctrl+C in their respective terminals.

## Live demonstration

Allow approximately **8–10 minutes**, plus any wait for the live AI. Use the desktop sidebar or **More** on a phone. The examples below are inputs for the presenter. The personal workspace starts without seeded student data.

### 1. Show a day in the student's life

Open **My day** and point to the selected date, queue and three time cards. Explain that an empty card means no result has been recorded.

1. Choose **Quick log**. Enter “Night sleep”, select **Sleep**, enter **7.5** hours and save.
2. Choose **Add plan**. Enter “Python practice”, select **Coding**, enter **30** minutes, optionally set a time, and choose **Add to day queue**.
3. Show that a plan alone does not increase recorded coding time. Choose **Record result**, enter **20** minutes and save.
4. Open **My progress**. Select **Coding** and show 30 planned versus 20 recorded. Switch between 1, 7 and 30 days. Return to **My day**.

**What to say** — “The journal separates my plan from my result. I can see the ten-minute gap without editing the original target.”

### 2. Turn an AI conversation into a goal

Open **AI coach** and send this prompt.

> I want to learn SQL joins in 3 days with 15 minutes a day. Give me three practical milestones, each lasting 15 minutes. Use the students and scores tables. Include a final practice query.

Check the finish date, daily limit, milestone names and total. Today counts as day one. With no weekday restriction and enough free time, the maximum is **3 × 15 = 45 minutes**. AI responses vary. If the proposal exceeds the budget, show the warning. Reduce scope, edit the durations or use **Shorten sessions to fit** when available. Recheck whether the tasks are realistic.

Choose **Make this my goal**. In **Learning goals**, show the original roadmap, milestone timeline and progress. Saving the goal and putting sessions on the calendar are separate actions.

### 3. Demonstrate partial completion and recovery

Choose **Queue next step**, then **Record result**. Enter **5 minutes** for the first 15-minute milestone. A 45-minute goal now has **40 minutes remaining**, including 10 on the first milestone.

Open **Learning goals → Plan remaining practice**. Use three calendar days and select **Additional free time after existing commitments** for this example. Enter 15 minutes, then choose **Preview goal schedule**. With an otherwise open calendar, the goal's own daily cap leaves 10 minutes today, 15 tomorrow and 15 the next day. Show the preview before choosing **Save goal schedule**. Check **Weekly calendar**.

If the plan cannot fit, explain the reported shortfall. **Revise with AI coach** allows the student to change the scope or deadline. Review which queued sessions will be replaced. Recorded work is preserved.

### 4. Practise and learn from a mistake

- From the goal, open its practice quiz. Select the milestone, question count and AI difficulty. Choose **Generate AI quiz**. Show the example and exercise before answering. For a short demonstration, choose 3 questions. The default is 10.
- Open **Code playground**, select **SQL** and run this query against the built-in practice tables.

```sql
SELECT s.name, sc.points
FROM students AS s
JOIN scores AS sc ON sc.student_id = s.id
WHERE sc.subject = 'Math'
ORDER BY sc.points DESC;
```

Expected rows are Ada with 90 and Ravi with 75. The practice database resets each run. It contains exercise data separate from the student's journal.

- Submit every answer and choose **Grade answers**. To reliably demonstrate a mistake in a fresh profile, use the first built-in Programming set and choose Queue for the last-in, first-out question. The correct answer is Stack.
- Open **Review mistakes** from the dashboard after a missed answer or from attempt history. Show the original choice, explanation, retry and flashcard interval. Open **Skill gaps**, choose a role and compare self-ratings with available practice evidence.

### 5. Demonstrate feasibility and the trained models

Open **Future simulator**. Use **60 minutes** of work, **2 days**, and **20 additional free minutes per day**. With room in both days the result is a **20-minute shortfall**. Increase the daily amount to 30. The work now fits. This is a capacity calculation.

Expand **Experimental forecast**. If the last 14 days lack enough entries, select **Enter my own estimates instead**. Try 180 minutes remaining, 7 days available, 25 minutes/day current pace, 45 proposed, 7.5 hours of sleep and 70% plans reached. Choose **Compare forecasts**. Show the two estimates and explain that the model was evaluated on simulated students. The exact model output can differ from simple division.

### 6. Close the demonstration

Reload and show the saved goal, journal and quiz history. Open **Account → Download backup** to explain portability. Show the cloud controls only if an appropriate account is available. Avoid restoring a backup over a personal workspace during a presentation.

**Closing line** — “The useful part is what happens after I fall behind. My recorded work stays intact, the app calculates what remains, and I can review a revised schedule before committing to it.”

## Feature guide

| Screen or control | What it does | Important behavior |
|---|---|---|
| My day | Queues plans and records actual activities | Study and coding use minutes, sleep uses hours. Future dates accept plans. |
| Activity form | Tracks study, coding, reading, exercise, water, college, commuting, assignments, screen time, focus, placement preparation, mood, energy and custom units | Supports optional times, notes, recurring daily or weekly entries, editing and deletion. A timed plan conflict identifies the other entry. |
| Overlapping activities | Identifies minutes already counted in another entry | Both categories remain visible. Shared minutes reduce the occupied-time calculation. |
| Weekly report and rhythm | Shows active days, learning streak, quiz results and daily patterns | Based on recorded entries. Missing entries do not establish inactivity. |
| Focus timer | Starts, pauses and resets a study countdown | When finished, choose to log the session. |
| Weekly calendar | Inspects dates and reschedules queued work | Drag a plan or select it and then choose a destination. Goal limits and conflicts still apply. |
| My progress | Compares planned and recorded work by period and category | The chart, results and history help explain missed targets. |
| AI coach | Answers questions, analyses the week and proposes editable roadmaps | Chat history can be saved, searched and deleted locally. Sending is explicit. |
| Learning goals | Tracks milestones, projects, deadlines and queued sessions | Progress uses logged minutes. Meeting a time target alone does not prove mastery. |
| Recovery planner | Redistributes remaining work for a goal or another project | Total budget subtracts commitments. Additional time assumes those commitments have already been allowed for. Preview before saving. |
| Future simulator | Checks capacity and compares two paces | Experimental estimates use the local ML models. Changing inputs does not reschedule anything. |
| Skill gaps | Compares 0–100 self-ratings to role targets | Practice scores and project history add context. Targets are reference values, not hiring criteria. |
| Practice quizzes | Built-in Programming, Python, Java and Aptitude sets, or AI-generated subjects | Choose 3, 5 or 10 questions, use one-at-a-time mode, resume a draft, grade and review. Difficulty applies to AI generation. |
| Mistake review | Retries incorrect answers and schedules flashcards | Review intervals are 1, 3 or 7 days. Older attempts may lack original choices. |
| Code playground | Runs exercises in a browser worker | SQL, JavaScript, a Python subset and basic Java translated to JavaScript. Java behavior can differ from a JVM. |
| Account | Downloads a file or manually transfers an encrypted account snapshot | File exports are unencrypted. Restore replaces the destination after confirmation. |
| Navigation | Changes dates, collapses the desktop sidebar and toggles the theme | Browser Back and Forward follow workspace screens. On mobile, use More for secondary tools. |

## Architecture

```mermaid
flowchart TD
  A[Student] --> B[React workspace]
  B <--> C[IndexedDB and browser storage]
  B --> D[FastAPI through Vite proxy]
  D --> E[NVIDIA chat completions]
  E --> F[Validated roadmap or lesson]
  F --> B
  D --> G[OR-Tools scheduling]
  D --> H[Random Forest and XGBoost]
  D --> I[Question banks and career targets]
  B --> J[Browser code worker]
  B <-->|Manual encrypted transfer| K[Supabase Auth and Postgres]
  L[Synthetic CSV data] --> M[Offline training and evaluation]
  M --> H
  M --> N[Reports and research models]
```

### Technology stack

| Layer | Technology and purpose |
|---|---|
| Interface | React 19, TypeScript 5, Vite 7, CSS, Lucide icons, Plus Jakarta Sans and React Markdown. The journal uses browser history and custom charts. |
| Application API | Python, FastAPI, Uvicorn, Pydantic input validation, HTTPX requests and python-dotenv configuration. |
| Local data | IndexedDB for activities. Local storage for goals, attempts, ratings, chats and preferences. Session storage holds activity drafts and selections. |
| Optional cloud | Supabase Auth, PostgreSQL, row-level security, Web Crypto and Zod backup validation. |
| Planning | Google OR-Tools CP-SAT for integer scheduling. |
| Machine learning | pandas, NumPy, scikit-learn, XGBoost, Optuna, PyTorch, joblib, SHAP and Matplotlib. |
| Practice runtime | Web Workers, SQLite via sql.js, QuickJS, Skulpt and java2js. |
| Quality checks | pytest for Python tests, Playwright with Chromium for user journeys and TypeScript plus Vite for the production build. |

See [frontend dependencies](frontend/package.json), [locked frontend versions](frontend/package-lock.json) and [Python dependencies](requirements.txt).

### How one activity moves through the system

1. [Journal.tsx](frontend/src/Journal.tsx) validates the form, date, duration, shared time and plan conflicts. Entries contain an ID, date, title, category, unit, planned and actual values, plus optional time and notes. An actual value of zero is a result. A missing actual value represents pending work.
2. Saving writes to IndexedDB. The dashboard, [daily tools](frontend/src/DayTools.tsx) and progress view recalculate from the stored records. A locally stored goal uses stable milestone identifiers to associate its practice sessions.
3. [LearningGoals.tsx](frontend/src/LearningGoals.tsx) calculates remaining milestone work. Already queued minutes are deducted when finding unscheduled work. Overdue items can be replaced by a confirmed recovery schedule.
4. [Scheduling rules](frontend/src/scheduling.ts) subtract shared minutes. The total-budget calculation counts queued timed work and logged study, coding, focus and placement practice. Both budget modes also respect the remaining physical minutes in a day.
5. [PersonalTools.tsx](frontend/src/PersonalTools.tsx) sends the remaining minutes and available capacity by date to the solver. Each day's allocation is a nonnegative integer bounded by its capacity. The sum must equal the requested work. The solver minimizes the largest daily allocation. If capacity is insufficient the API returns the missing minutes.
6. The student approves the proposed schedule. Future simulator comparisons remain separate from the queue.

### API map

| Method and route | What to show |
|---|---|
| `GET /api/journal/coach/status` | Configuration status and model name |
| `POST /api/journal/coach` | Chat, journal analysis, structured goal suggestions and revisions |
| `POST /api/journal/practice` | AI lesson, exercise, questions, answer indices and explanations |
| `GET /api/quizzes/{topic}` | Built-in questions with count and variant |
| `POST /api/quizzes/{topic}/grade` | Backend grading for the requested built-in set |
| `GET /api/career-targets` | CSV targets plus role references in code |
| `POST /api/plan` | Feasibility, shortfall or daily minute allocation |
| `POST /api/forecast` | Local model inference for one pace |
| `GET /api/coach/status` and `POST /api/coach` | Separate authenticated tracker integration. It expects additional Supabase records and is outside the current journal demonstration. |

For a quick technical demo, run these from another terminal while the API is running. Neither call uses NVIDIA credits or writes journal entries.

```powershell
Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/plan' -Method Post -ContentType 'application/json' -Body '{"minutes":40,"capacities":[10,15,15]}'
Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/forecast' -Method Post -ContentType 'application/json' -Body '{"remaining_days":7,"work":180,"velocity":25,"observed_days":14,"mean_sleep":7.5,"task_completion_rate":0.7}'
```

The first response should have `feasible=true` and `minutes=[10,15,15]`. The second returns `probability` and `days`. The UI presents approximate days. The API expects a completion fraction, so 70% becomes 0.7.

## NVIDIA integration

**Configured model** — `nvidia/nemotron-3.5-bolt-e4b`. This is a hosted language model accessed through the NVIDIA chat completions API. This repository contains no Nemotron fine-tuning run. The earlier `systemone` decision-model example is separate from the implemented coach.

| Setting | Implementation |
|---|---|
| Method and URL | `POST https://integrate.api.nvidia.com/v1/chat/completions` |
| Authentication | Backend supplies `Authorization: Bearer <NVIDIA_API_KEY>` and a JSON body. |
| Normal request | System instructions, recent messages and model ID. FastAPI reads the assistant message from `choices[0].message.content`. |
| Roadmap | The prompt requests structured JSON within a goal block. The backend parses and validates it, can retry extraction, and applies scheduling preferences. The UI checks the budget and asks the student to save. |
| Personal analysis | The journal supplies seven days of category totals, planned and completed counts and pending counts. Up to 12 recent messages are included. Activity notes and titles are excluded from the automatic summary. Anything typed into chat or included in a shared roadmap can be sent. |
| Adaptive practice | Subject or goal, selected milestone, difficulty, count and recent or missed questions guide generation. The backend checks structure, distinct options and question count. Generated answers are graded in the browser. |
| Limits | The local journal endpoints require a loopback client and origin. Coaching and AI practice share a 10-request-per-minute limit per API process. A valid configuration still depends on provider availability. |

The local coach does not continuously monitor the student or automatically retrain on the journal. Model-generated explanations and answer keys can contain mistakes. Use the code playground or a trusted reference to verify them.

Implementation links — [NVIDIA request and validation](backend/journal_coach.py), [conversation and goal preview](frontend/src/JournalAssistant.tsx), [quiz UI](frontend/src/Learning.tsx), [built-in grading](backend/learning.py) and [follow-up questions](backend/practice_sets.py).

## Dataset

The supplied [Life Twin AI Complete CSV dataset](dataset/Life_Twin_AI_Complete_CSV/) contains **6,000 fictional Chennai students over 180 days**, with **1,080,000 daily activity rows**. It is synthetic. The data creator describes assumed routines, simulated quizzes, hypothetical recovery plans and arithmetic scenarios in [read_me.csv](dataset/Life_Twin_AI_Complete_CSV/read_me.csv). The project does not establish real-world accuracy or causal effects.

| File | Rows | Role |
|---|---:|---|
| `students.csv` | 6,000 | Fictional cohort profiles |
| `splits.csv` | 6,000 | Student-level train, validation and test membership |
| `daily_activities.csv` | 1,080,000 | Activity clustering, anomaly baselines and sequence forecasting |
| `goals.csv` | 36,000 | Goal records and ownership checks |
| `ml_features.csv` | 107,900 | Goal snapshots and labels for achievement and duration |
| `anomaly_examples.csv` | 9,000 | Evaluation scenarios with injected labels |
| `career_skill_targets.csv` | 18 | Role reference scores used by the API |
| `quiz_attempts.csv` | 648,000 | Simulated quiz history |
| `skill_history.csv` | 216,000 | Simulated skill measurements |
| `schedule_examples.csv` | 36,000 | Example schedules |
| `recovery_plans.csv` | 19,857 | Hypothetical recovery records |
| `what_if.csv` | 144,000 | Simulated scenarios |
| `read_me.csv` | 13 | Provenance and limitations |

The final five data tables before the readme are reference material. The live planner solves the user's constraints and the quiz service generates or selects questions independently. The personal dashboard does not import the synthetic cohort. [Dataset audit](reports/dataset-audit.json) lists row counts, missing values and consistency checks.

## Training and results

### Training workflow

1. Join records to `splits.csv` by `student_id`. The training group contains 4,200 students (70%), validation 900 (15%) and test 900 (15%). Keeping a student's snapshots together reduces leakage between groups.
2. Derive remaining work as `max(0, target_minutes - progress_minutes)`, pace as `progress_minutes / observed_days`, and estimated time as `work / max(velocity, 1)`. The other inputs are remaining days, observed days, mean sleep and task completion rate.
3. Train the classifier on `label_achieved`. Compare seven 80-tree Random Forest configurations on validation Brier score. The selected model uses seven inputs, minimum leaf size 15 and square-root feature sampling. Candidates also tested a deadline-margin feature.
4. For duration, retain rows with a present, nonnegative `label_remaining_completion_days`. Tune XGBoost through 10 Optuna trials with early stopping. Compare against linear regression.
5. Train the separate activity models, save artifacts and evaluate on held-out students. [train.py](ml/training/train.py) trains the tabular models. [forecast.py](ml/training/forecast.py) trains the LSTM.

| Eligible goal snapshots | Train | Validation | Test |
|---|---:|---:|---:|
| Achievement | 75,534 | 16,181 | 16,185 |
| Duration | 75,423 | 16,163 | 16,152 |

### Models used by the running forecast API

| Model and metric | Validation | Test |
|---|---:|---:|
| Random Forest accuracy | 91.89% | **92.25%** |
| Precision | 91.39% | 92.02% |
| Recall | 90.00% | 90.45% |
| F1 | 90.69% | 91.22% |
| ROC AUC | 0.9786 | 0.9811 |
| Brier score, lower is better | 0.05714 | 0.05427 |
| XGBoost mean absolute error | 5.04 days | **4.97 days** |
| XGBoost root mean squared error | 7.61 days | 7.45 days |
| XGBoost R² | 0.9044 | 0.9045 |
| Linear baseline mean absolute error | 6.79 days | 6.65 days |
| Linear baseline root mean squared error | 11.44 days | 10.93 days |
| Linear baseline R² | 0.7838 | 0.7945 |

**How to interpret the result.** The classifier correctly labelled 14,930 of 16,185 held-out synthetic snapshots. It produced 8,407 true negatives, 566 false positives, 689 false negatives and 6,523 true positives. The duration model reduced mean absolute error by about 1.68 days versus the linear baseline. The 4.97-day average error is especially important when presenting a three-day goal. Use the capacity check for exact scheduling.

The API loads [achievement.joblib](models/achievement.joblib) and [duration.joblib](models/duration.joblib). It compares two scenarios by receiving two requests with different daily velocities. The UI uses a 14-day lookback, estimates pace over recorded activity days and accepts manual estimates when history is sparse. Results are conditional estimates. The 92.25% figure applies only to the achievement classifier on this dataset. It does not measure coach quality, quiz correctness or an individual student's chance of success.

### Additional models evaluated offline

| Model | Task | Saved result |
|---|---|---|
| Linear regression | Duration baseline | Test MAE 6.65 days |
| StandardScaler + K-Means | Group average study, coding, exercise and sleep profiles | Selected 2 clusters from 2–6. Silhouette 0.4200 validation and 0.4058 test |
| Isolation Forest | Score deviations from preceding 14-day study and sleep averages | ROC AUC 1.000 on validation and test injected events. Synthetic separability limits generalization. |
| PyTorch LSTM | Estimate next-day study, coding and completed tasks | 14-day input window sampled every seventh day, 24 hidden units, 3 outputs, Adam optimizer, CPU run of 12 epochs in 83.61 seconds |

The LSTM uses training-set normalization. Its validation loss fell from 0.670149 at epoch 1 to a best of 0.648112 at epoch 12. Test mean absolute errors are below.

| Prediction | LSTM | Repeat last day | Window average |
|---|---:|---:|---:|
| Study minutes | 16.89 | 27.77 | 21.66 |
| Coding minutes | 18.71 | 31.04 | 20.46 |
| Completed tasks | 1.27 | 1.72 | 1.30 |

The LSTM checkpoint is `models/forecast.pt`. Despite the filename, `POST /api/forecast` uses the Random Forest and XGBoost models. The linear baseline, LSTM, clustering and anomaly models are offline experiments. The recovery planner uses optimization and the dashboard totals use arithmetic.

## Logs and reproduction

**Evidence to open during a project review**

| File | What it establishes |
|---|---|
| [models.json](reports/models.json) | Validation and test metrics, feature names, confusion matrices and recorded timings |
| [achievement-tuning.json](reports/achievement-tuning.json) | Seven candidate configurations and validation Brier scores |
| [train-run.log](reports/train-run.log) | Optuna trial output from 16 December 2026. Trial 2 had the best validation MSE of 57.862955 among trials 0–9. |
| [forecast.json](reports/forecast.json) | CPU runtime, all epoch losses and LSTM versus baseline errors |
| [training.log](reports/training.log) | An earlier failed invocation missing joblib. Keep this separate from the successful evaluation reports. |
| [forecast-run.log](reports/forecast-run.log) | Empty in this checkout. Use the JSON report for epoch history. |
| [Achievement bar](reports/achievement-bar.png) and [waterfall](reports/achievement-waterfall.png) | SHAP feature contributions across a sample and for one example |
| [Duration bar](reports/duration-bar.png) and [waterfall](reports/duration-waterfall.png) | SHAP explanations for predicted duration in days |

The [explanation script](scripts/explain.py) samples 128 test snapshots. Its bar charts summarize feature influence and waterfall charts show how one prediction differs from its baseline. These describe model behavior, not causes.

### Saved-model check on 18 December 2026

The following console output came from loading the existing artifacts, rebuilding the feature columns from the supplied CSVs and scoring the test partition. No new training was performed. This check verified the classifier and regressors and inspected two saved model settings. The remaining metrics above come from the original reports.

```text
Verification of saved artifacts, no training performed
Achievement snapshots {'test': 16185, 'train': 75534, 'validation': 16181}
Duration snapshots {'test': 16152, 'train': 75423, 'validation': 16163}
Achievement test accuracy 0.9224590670373803 AUC 0.9811461175292686
duration test MAE 4.9697871079844615 R2 0.9045177998260014
XGB best iteration 404
linear test MAE 6.646945050121983 R2 0.7945090552989789
Groups 2
LSTM window 14
```

### Reproduce in a separate project copy

Run from the root with dependencies installed. **Training overwrites saved models and JSON reports.** Preserve the original files if you need to compare runs. Only load trusted joblib and PyTorch files.

```powershell
python scripts/audit.py
python ml/training/train.py 2>&1 | Tee-Object -FilePath reports/train-repeat.log
python ml/training/forecast.py --window 14 --batch 256 2>&1 | Tee-Object -FilePath reports/forecast-repeat.log
python scripts/explain.py
Get-Content reports/models.json
Get-Content reports/forecast.json
```

Use `python ml/training/train.py --achievement-only` to rerun just classifier selection. It still writes the selected artifact and metrics. Restart the API to reload models. Several scripts write their main results directly to JSON even when the terminal is quiet. Hardware and library versions can affect runtime and numerical results.

### Test the project

Run from the root. For the default Playwright setup, stop any existing API on 8000 before starting, since the test runner launches its own servers on 8000 and 5187. Use a shell with the project Python environment active.

```powershell
python -m pytest -q
Push-Location frontend
npm.cmd run build
npx.cmd playwright install chromium
npx.cmd playwright test
Pop-Location
```

For live NVIDIA checks, set `$env:LIFE_TWIN_TEST_LIVE_COACH='1'` before the browser tests. Live requests require internet access, a working key and provider quota. Use `$env:LIFE_TWIN_REUSE_SERVER='1'` if reusing an API already running from this project. See [Playwright configuration](frontend/playwright.config.ts) and [browser tests](frontend/e2e/).

## Data handling and limitations

- **Local first.** Journal entries live in this browser. Switching host, port, device or profile changes the storage location. Clearing site data can erase local records. Use a private backup before resetting anything.
- **Manual cloud transfer.** The current frontend uses `VITE_LIFE_TWIN_SYNC_ONLY=1`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `frontend/.env.local`. Use a publishable client key. Existing accounts can sign in, choose a separate backup passphrase of at least 12 characters, then explicitly upload or restore. No continuous background sync is implemented. The shared project's other application tables are outside this workflow.
- **Backup scope.** The snapshot covers activities, notes, goals, practice attempts, quiz drafts, skill ratings and practice code. Chats remain local. [Backup.tsx](frontend/src/Backup.tsx) validates the snapshot. [vault.ts](frontend/src/vault.ts) uses PBKDF2-SHA-256 with 600,000 iterations and AES-256-GCM for cloud payloads. Losing the passphrase makes the encrypted copy unrecoverable.
- **Database isolation.** [Migration 007](supabase/migrations/007_life_twin_sync.sql) defines the dedicated table and owner-only policies. Verify the project before applying migrations. The existing sync-only configuration does not require provisioning the separate tracker schema. Real cross-device sign-in and restore still need an authorized user account to demonstrate.
- **Boundaries.** The code playground is for practice. Streaks and time-based milestones track activity. AI quiz scores and career targets are learning aids. The dataset has no verified real-world follow-up outcomes.

## Troubleshooting

| Symptom | Check or action |
|---|---|
| Dashboard opens empty | Confirm the journal date and original browser origin. Add a result with Quick log. A queued item alone does not count as recorded time. |
| Coach disabled or unavailable | Check the status endpoint, root environment file and API restart. Use the local UI. If rate limited, wait a minute. Never display the key. |
| Internet or NVIDIA unavailable during the demo | Demonstrate the journal, built-in quiz, manual recovery plan and capacity comparison with the local API running. Explain which live AI steps were skipped. |
| Proposal has too much work | Check the finish date, weekday setting and daily cap. Edit milestones or choose a later deadline. A shorter time allocation may still require reducing scope. |
| Recovery says no free minutes | Check queued commitments, shared time and the goal's daily cap. Select additional free time only if it is genuinely extra. |
| Experimental forecast cannot run | Record the relevant activity, sleep and a planned result or enter estimates. Check the two model files if the API returns 503. |
| Browser tests fail to start | Check Python dependencies, Chromium installation and port ownership. The test frontend uses 5187, separate from 5173. |

## Presentation questions

**What makes this a digital twin?** The app maintains a changing representation of the student's routine, goals and outcomes. It uses that record to compare potential future routines. It does not reproduce a person's mind or guarantee future behavior.

**Did you train NVIDIA's model?** No. NVIDIA hosts the language model. The project trained its own prediction and analysis models on the supplied synthetic tables.

**Why use both AI and a solver?** The language model proposes learning content. The scheduler enforces numerical limits. A student can inspect and approve a schedule independently of the generated text.

**What should be improved next?** Validate on consented real-world outcomes, measure forecast error by planning horizon, evaluate AI question quality with teachers and test encrypted restore across devices. These checks would support stronger claims about educational usefulness.
