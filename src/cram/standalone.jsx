import { createRoot } from 'react-dom/client';
import '../typography.css';
import Cram from './Cram.jsx';

const params = new URLSearchParams(location.search || location.hash.slice(1));
createRoot(document.getElementById('root')).render(
  <Cram standalone initialTrack={params.get('track')} auto={params.get('mode') === 'play'}/>
);
