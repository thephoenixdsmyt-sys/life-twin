# Life Twin AI

The home page opens **My day**, a personal activity queue and journal. Select a date, name an activity, choose its category and enter a planned amount. Choose **Record result** when you finish, or **Log an activity** to record something unplanned. A recorded zero is distinct from a pending result.

**My progress** calculates daily, seven-day and thirty-day summaries from your entries, including planned and actual quantities, activity history and recorded-day time averages. Day boundaries follow the browser's local calendar. Personal journal entries are stored in IndexedDB for this browser profile and site address. Clearing site storage removes them. The optional cloud account workspace has separate records.

The daily overview shows recorded study, coding, and sleep. The weekly chart can display each individually. Recovery planner generates a dated schedule that can be added to the journal. Future simulator estimates two hypothetical paces using the trained synthetic-data models. Skill gaps compares saved self-assessments with reference scores. Practice quizzes uses objectively scored question banks.

Ask the AI coach general questions or request a learning roadmap. Review or edit the proposed milestones and choose a daily practice limit before selecting **Make this my goal**. **Learning goals** keeps the original roadmap, and the queue splits practice into sessions within the daily limit. **Recovery planner** replaces overdue goal sessions when you save a new preview and schedules outstanding milestones around upcoming plans. **My day** shows overdue sessions and offers to move them to today. Future dates accept planned activities. **Future simulator** starts with a basic capacity check and explains which journal entries are needed for an experimental forecast. Goals and graded quiz attempts are saved in this browser. The active coach conversation stays open while you move between workspace screens and resets when the page reloads.

AI coach sends the current question, conversation, and seven days of category totals to NVIDIA when you ask. For local development, set `LOCAL_JOURNAL_COACH=1`, `NVIDIA_API_KEY`, and a compatible chat model in `NVIDIA_MODEL` in the root `.env`, then restart the API. The local coach is intended for a loopback-only development server.


## Run
From the repository root, install Python 3.10 dependencies with `python -m pip install -r requirements.txt`. Run `python -m uvicorn backend.main:app --port 8000`. Open a second terminal in frontend, run `npm ci` and `npm run dev`, then open the local URL printed by Vite. Swagger is available at http://localhost:8000/docs.

## Reproduce
Run `python scripts/audit.py`, then `python ml/training/train.py` and `python ml/training/forecast.py --window 14`. Keep the supplied CSVs in dataset/Life_Twin_AI_Complete_CSV. Models are local trusted artifacts. Use `python -m pytest tests` and run `npm run build` in frontend to check the API and compile the UI.

Goal duration evaluation covers observed completions. Inputs include remaining minutes, observed average velocity and the implied remaining duration. The classifier uses the same timestamp features. The LSTM evaluates next-day study minutes, coding minutes and task counts every seventh day. Test records belong to separate students. See reports for validation and test metrics. These results describe the supplied simulator.


## Model tuning
Run `python ml/training/train.py --achievement-only` to compare the baseline and candidate forests using validation Brier score (lower is better). The selected model predicts the probability of meeting the deadline. Candidate scores are in reports/achievement-tuning.json. Run `python scripts/explain.py` after training to refresh the SHAP plots. Restart the API after replacing model artifacts.


## Account workspace
Apply the SQL files in supabase/migrations in numeric order to the intended Supabase project. Copy frontend/.env.example to frontend/.env.local and supply the project URL and publishable or anon key. Configure the site URL and allowed redirect URLs in Supabase Auth for your frontend origin. Restart Vite. Use My account for registration, email sign-in, recovery and personal goal, activity, habit, skill and task records.

## Hosted deployment

GitHub Actions builds the frontend for [GitHub Pages](https://thephoenixdsmyt-sys.github.io/life-twin/). The Life Twin Supabase project provides authentication and account storage. The hosted site supports the local journal and Supabase account features.

The hosted AI coach uses the `coach` Supabase Edge Function and requires a confirmed Life Twin account. Set `NVIDIA_API_KEY` in Supabase Edge Function Secrets. The function defaults to `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` and accepts an optional `NVIDIA_MODEL` secret. It verifies the user session in the handler. Deploy with gateway JWT verification disabled so browser status requests and CORS preflights can reach the handler. Hosted chat sends the submitted conversation to NVIDIA.

Forecasting, planning, skill references, and standard quiz banks require the FastAPI service. To connect a Python deployment to Pages, set the `VITE_API_URL` repository variable to the HTTPS origin of the API, configure that service or its proxy to allow requests from `https://thephoenixdsmyt-sys.github.io`, and rerun the Pages workflow.
