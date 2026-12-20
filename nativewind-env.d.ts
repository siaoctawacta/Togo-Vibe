/// <reference types="nativewind/types" />

// TS 6 checks side-effect imports; let `import './global.css'` resolve.
declare module '*.css';
