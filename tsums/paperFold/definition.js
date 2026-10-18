import handler,{tables} from './skill.js';
import { createStandardVisuals } from '../../tdk/standardVisuals.js';
export default {
  id:'paperFold',name:'ペーパーフォールド',skillName:'PAPER FOLD',imageSrc:'./tsums/paperFold/image.svg',score:160,
  boardColor:'#ffe4a2',color:'#ffe4a2',light:'#fffced',dark:'#a35f2d',accent:'#81ffe3',
  developmentOnly:false,modes:{manual:true,cpu:false,strongest:false},
  subTsums:{3:['jafarGenie','grim'],4:['guidingMoana','jafarGenie','grim'],5:['coronationElsa','jamilViper','jafarGenie','grim']},
  capabilities:{tick:true,tap:true,chainStart:true,chainCommit:false,drag:true,pointerUp:true,spawn:false,augmentClear:false},
  timing:{presentation:{durationMs:0,pauseClock:false,pausePhysics:false},endPause:{durationMs:0,pauseClock:false,pausePhysics:false}},
  tables,handler,visuals:createStandardVisuals('#81ffe3','PAPER FOLD')
};
