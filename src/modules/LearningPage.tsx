import type {Screen} from '../routing/router'
import {DigitalLearningView} from './DigitalLearningView'
import {DigitalLearningLabAssistantView} from './DigitalLearningLabAssistantView'

export function LearningPage({screen}:{screen:Screen}){
  return screen.user.role==='LAB_ASSISTANT' ? <DigitalLearningLabAssistantView/> : <DigitalLearningView screen={screen}/>
}
