from pathlib import Path
import json, time, argparse
import numpy as np
import pandas as pd
import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

root=Path(__file__).resolve().parents[2]
data=root/"dataset/Life_Twin_AI_Complete_CSV"
parser=argparse.ArgumentParser()
parser.add_argument("--window",type=int,choices=[7,14,30],default=14)
parser.add_argument("--batch",type=int,default=256)
args=parser.parse_args()
start=time.monotonic()
torch.manual_seed(42)
torch.set_num_threads(4)
device="cuda" if torch.cuda.is_available() else "cpu"
cols=["study_minutes","coding_minutes","tasks_completed"]
frame=pd.read_csv(data/"daily_activities.csv",usecols=["date","student_id",*cols]).sort_values(["student_id","date"])
split=pd.read_csv(data/"splits.csv").set_index("student_id").split
def windows(group):
    xs,ys=[],[]
    for _,g in frame[frame.student_id.map(split)==group].groupby("student_id"):
        arr=g[cols].to_numpy(dtype="float32")
        for day in range(args.window,len(arr),7):
            xs.append(arr[day-args.window:day]); ys.append(arr[day])
    return torch.from_numpy(np.stack(xs)),torch.from_numpy(np.stack(ys))
x,y=windows("train")
mean=x.mean((0,1)); scale=x.std((0,1)).clamp(min=.001)
def loader(x,y,shuffle=False):
    return DataLoader(TensorDataset((x-mean)/scale,(y-mean)/scale),batch_size=args.batch,shuffle=shuffle)
train=loader(x,y,True)
vx,vy=windows("validation")
valid=loader(vx,vy)
class Forecast(nn.Module):
    def __init__(self):
        super().__init__()
        self.lstm=nn.LSTM(3,24,batch_first=True)
        self.head=nn.Linear(24,3)
    def forward(self,x):
        return self.head(self.lstm(x)[0][:,-1])
model=Forecast().to(device)
opt=torch.optim.Adam(model.parameters())
scheduler=torch.optim.lr_scheduler.ReduceLROnPlateau(opt,patience=1)
best=float("inf"); losses=[]
path=root/"models/forecast.pt"
for epoch in range(12):
    model.train()
    for xx,yy in train:
        loss=nn.functional.mse_loss(model(xx.to(device)),yy.to(device))
        opt.zero_grad(); loss.backward(); opt.step()
    model.eval()
    with torch.no_grad():
        loss=sum(float(nn.functional.mse_loss(model(xx.to(device)),yy.to(device)))*len(xx) for xx,yy in valid)/len(vx)
    losses.append(loss); scheduler.step(loss)
    if loss<best:
        best=loss; best_epoch=epoch
        torch.save(dict(state=model.state_dict(),mean=mean,scale=scale,window=args.window,columns=cols),path)
    if epoch-best_epoch>=3: break
model.load_state_dict(torch.load(path,map_location=device)["state"])
result={}
for group,(xx,yy) in [("validation",(vx,vy)),("test",windows("test"))]:
    with torch.no_grad():
        pred=torch.cat([model(batch.to(device)).cpu() for batch,_ in loader(xx,yy)])*scale+mean
    result[group]={name:(value-yy).abs().mean(0).tolist() for name,value in [("lstm_mae",pred),("last_mae",xx[:,-1]),("mean_mae",xx.mean(1))]}
(root/"reports/forecast.json").write_text(json.dumps(dict(columns=cols,device=device,seconds=time.monotonic()-start,loss=losses,metrics=result),indent=2))
