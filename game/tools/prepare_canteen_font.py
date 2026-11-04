from pathlib import Path
import os
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps
from fontTools.varLib.instancer import instantiateVariableFont
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ.get('CANTEEN_ARTIFACT_DIR',str(ROOT.parent/'output/campus-canteen-implementation-20261104')))
font=TTFont(ROOT/'.asset-cache/third-party/noto-sans-sc/NotoSansSC-VF.ttf')
opt=subset.Options();opt.layout_features=[]
sub=subset.Subsetter(options=opt);sub.populate(text='小食堂老师热水');sub.subset(font)
font=instantiateVariableFont(font,{'wght':600},inplace=False);removeOverlaps(font,removeHinting=True)
OUT.mkdir(parents=True,exist_ok=True);font.save(OUT/'CanteenLabels.ttf')
