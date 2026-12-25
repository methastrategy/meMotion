import './styles/tokens.css';
import './styles/layout.css';
import './styles/controls.css';
import './styles/desktop-stage.css';
import { MeAnimaApp } from './ui/app-shell.js';
import { mountRenderView } from './ui/render-view.js';

const appEl = document.getElementById('app') || document.body;
const params = new URLSearchParams(window.location.search);

if (params.get('render') === '1') {
  void mountRenderView(appEl);
} else {
  new MeAnimaApp(appEl);
}
