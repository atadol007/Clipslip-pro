import type { UILanguage } from './types';

export interface Strings {
  tagline: string;
  home: string;
  editor: string;
  brandKit: string;
  templates: string;
  history: string;
  settings: string;
  help: string;
  export: string;
  undo: string;
  redo: string;
  saved: string;
  localMode: string;
  cloudMode: string;
  step1: string;
  step2: string;
  step3: string;
  step4: string;
  step5: string;
  step6: string;
  uploadTitle: string;
  uploadHint: string;
  chooseFile: string;
  useSample: string;
  rightsCheck: string;
  splitTitle: string;
  equalParts: string;
  customDurations: string;
  numberOfParts: string;
  secondsPerPart: string;
  coverWholeVideo: string;
  divideIntoN: string;
  startOffset: string;
  endLimit: string;
  overlapSeconds: string;
  lastPartPolicy: string;
  smartBoundaries: string;
  smartBoundariesNote: string;
  canvasRatio: string;
  videoFrame: string;
  background: string;
  profile: string;
  overlays: string;
  layout: string;
  enhance: string;
  captions: string;
  generateCaptions: string;
  uploadCaptions: string;
  titlesAndHashtags: string;
  generateAll: string;
  generateMissing: string;
  regenerateSelected: string;
  basicMode: string;
  downloadAllZip: string;
  renderAllClips: string;
  preExportChecklist: string;
  postingPlanner: string;
  partLabel: string;
  clipsList: string;
  inspector: string;
  newProject: string;
}

const EN: Strings = {
  tagline: 'Split once. Post everywhere.',
  home: 'Home',
  editor: 'Editor',
  brandKit: 'Brand Kit',
  templates: 'Templates',
  history: 'Downloads',
  settings: 'Settings',
  help: 'Help',
  export: 'Export',
  undo: 'Undo',
  redo: 'Redo',
  saved: 'Saved',
  localMode: 'Local mode',
  cloudMode: 'Cloud mode',
  step1: 'Upload',
  step2: 'Split',
  step3: 'Design',
  step4: 'Captions',
  step5: 'Titles & Tags',
  step6: 'Export',
  uploadTitle: 'Upload video',
  uploadHint: 'Drop MP4, MOV, MKV, WEBM, AVI, M4V, TS, or 3GP. Stays on your device in Local mode.',
  chooseFile: 'Choose file',
  useSample: 'Try demo project',
  rightsCheck: 'I own this video or have permission to use it.',
  splitTitle: 'Sequential Split Planner',
  equalParts: 'Equal parts',
  customDurations: 'Custom durations',
  numberOfParts: 'Number of parts',
  secondsPerPart: 'Seconds per part',
  coverWholeVideo: 'Cover whole video',
  divideIntoN: 'Divide evenly into N parts',
  startOffset: 'Start offset',
  endLimit: 'Stop at (optional)',
  overlapSeconds: 'Overlap seconds',
  lastPartPolicy: 'Short last part',
  smartBoundaries: 'Smart pause boundaries',
  smartBoundariesNote: 'Moves cuts up to 2s to nearest pause. This is not highlight detection.',
  canvasRatio: 'Canvas',
  videoFrame: 'Video Frame',
  background: 'Background',
  profile: 'Brand Profile',
  overlays: 'Overlays',
  layout: 'Layout',
  enhance: 'Enhance',
  captions: 'Captions',
  generateCaptions: 'Generate captions',
  uploadCaptions: 'Upload captions',
  titlesAndHashtags: 'Titles and hashtags',
  generateAll: 'Generate all',
  generateMissing: 'Generate missing',
  regenerateSelected: 'Regenerate',
  basicMode: 'Basic offline mode',
  downloadAllZip: 'Download all (ZIP)',
  renderAllClips: 'Render & package all clips',
  preExportChecklist: 'Pre-export checklist',
  postingPlanner: 'Posting planner',
  partLabel: 'Part',
  clipsList: 'Clips',
  inspector: 'Inspector',
  newProject: 'New project',
};

export function getStrings(_lang?: UILanguage): Strings {
  return EN;
}
