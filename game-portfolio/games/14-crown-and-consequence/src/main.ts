import { mount } from 'svelte';
import App from './App.svelte';
import './style.css';
import { registerPWA } from './platform';
mount(App, { target: document.getElementById('app')! });
registerPWA();
