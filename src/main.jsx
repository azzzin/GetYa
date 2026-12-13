import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './figma.css';
import './styles.css';

const params = new URLSearchParams(location.search);
const FinalGame = React.lazy(() => import('./final/FinalGame.jsx'));
const DayOne = React.lazy(() => import('./dayOne/DayOne.jsx'));
const legacyScene = /^(32|37):/.test(params.get('scene') ?? '');
const previousVersion = params.get('version') === 'prototype' || legacyScene || location.pathname.includes('/final-preview/');
const View = params.get('version') === 'mvp' || params.has('endingPreview') ? App : previousVersion ? FinalGame : DayOne;
createRoot(document.getElementById('root')).render(<React.StrictMode><React.Suspense fallback={null}><View /></React.Suspense></React.StrictMode>);
