import { StateMachineWorkspace } from './ui/StateMachineWorkspace';

/** Application frame. Stage 2 adds the Activity and Sequence workspaces beside this one. */
export function App() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>State Machine Diagram Layout Editor</h1>
      </header>
      <StateMachineWorkspace />
    </div>
  );
}
