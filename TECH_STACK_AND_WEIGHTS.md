# Life Twin AI — Technology stack and model weights

## Technology stack

| Layer | Technologies | Purpose |
|---|---|---|
| Web interface | React 19, TypeScript 5, Vite 7, CSS, Lucide, Plus Jakarta Sans | Dashboard, goals, forms, charts and mobile navigation |
| Backend | Python 3.10, FastAPI, Uvicorn, Pydantic, HTTPX, python-dotenv | Validate requests, serve predictions and contact NVIDIA |
| Browser storage | IndexedDB, localStorage, sessionStorage | Activities, goals, quiz results, chats and drafts |
| Cloud backup | Supabase Auth, PostgreSQL, row-level security, Web Crypto, Zod | Sign-in and manual encrypted backup and restore |
| AI coach | NVIDIA Nemotron through the chat completions API | Advice, roadmaps, lessons and quizzes |
| Scheduling | Google OR-Tools CP-SAT | Allocate work across days within available time |
| Training | pandas, NumPy, scikit-learn, XGBoost, Optuna, PyTorch | Prepare data, train models and tune settings |
| Model storage and analysis | joblib, PyTorch checkpoints, SHAP, Matplotlib | Save trained models and explain predictions |
| Code playground | Web Workers, sql.js, QuickJS, Skulpt, java2js | Run SQL, JavaScript and basic Python and Java exercises |
| Testing | pytest, Playwright, Chromium | API tests and browser workflows |

[Frontend packages](frontend/package.json) · [Python dependencies](requirements.txt) · [API implementation](backend/main.py)

## Saved model weights

The six local models were trained on synthetic records for 6,000 fictional students. The file sizes below include model settings and other saved data. Tree models store decision rules and leaf values. The LSTM stores numerical weight and bias arrays.

| Model | Saved file | Size in bytes | Use |
|---|---|---:|---|
| Random Forest classifier | [achievement.joblib](models/achievement.joblib) | 14,100,345 | Forecast API estimates the probability of meeting a deadline |
| XGBoost regressor | [duration.joblib](models/duration.joblib) | 1,853,671 | Forecast API estimates days remaining |
| Linear regression | [linear.joblib](models/linear.joblib) | 1,025 | Offline comparison for duration prediction |
| K-Means | [activity_clusters.joblib](models/activity_clusters.joblib) | 18,489 | Offline grouping of activity patterns |
| Isolation Forest | [activity_anomalies.joblib](models/activity_anomalies.joblib) | 1,272,749 | Offline detection of unusual study and sleep patterns |
| LSTM | [forecast.pt](models/forecast.pt) | 15,003 | Offline prediction of next-day study, coding and completed tasks |

### LSTM parameter counts

The saved checkpoint contains **2,883 learned parameters**. The model reads 14 days of history, uses 24 hidden units and produces three outputs.

| Tensor | Values |
|---|---:|
| Input weights | 288 |
| Recurrent weights | 2,304 |
| Input biases | 96 |
| Recurrent biases | 96 |
| Output weights | 72 |
| Output biases | 3 |

### NVIDIA model

The server calls **nvidia/nemotron-3.5-bolt-e4b** at `https://integrate.api.nvidia.com/v1/chat/completions`. NVIDIA hosts the model weights. The project uses the API for inference.

### Where predictions appear

- **My day → Goal outlook** calculates an estimated finish date from recorded progress and elapsed days.
- **Future simulator → Experimental forecast** calls `POST /api/forecast` using the Random Forest and XGBoost files.
- **Recovery planner** uses the scheduling solver to find a feasible allocation.

## Training evidence

The held-out synthetic test set produced **92.25% accuracy** for the Random Forest and **4.97 days mean absolute error** for XGBoost. These results describe the simulated cohort.

[Training code](ml/training/train.py) · [LSTM code](ml/training/forecast.py) · [Evaluation results](reports/models.json) · [LSTM results](reports/forecast.json) · [Dataset notes](dataset/Life_Twin_AI_Complete_CSV/read_me.csv)
