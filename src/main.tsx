import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { App } from './view';
import { startJourny } from './controller';
import './styles.css';
const root = createRoot(document.getElementById('app')!);
let revision=0;
startJourny(view=>flushSync(()=>root.render(<App key={++revision} view={view}/>)));
