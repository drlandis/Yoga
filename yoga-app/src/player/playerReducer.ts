import type { Flow } from '../data/types';

/**
 * Flow player state machine. Pure, so it is easy to test and to reuse for audio cues later.
 *
 * lead-in: a few seconds to get onto the mat, showing the first pose.
 * holding: counting down the current step's hold time.
 * complete: all steps done.
 */
export type PlayerPhase = 'lead-in' | 'holding' | 'complete';

export interface PlayerState {
  phase: PlayerPhase;
  paused: boolean;
  stepIndex: number;
  /** Seconds left in the lead-in or the current hold. */
  remaining: number;
  /** Seconds spent holding poses, for the session record. */
  activeSeconds: number;
  stepsCompleted: number;
}

export type PlayerAction =
  | { type: 'tick'; seconds: number }
  | { type: 'toggle-pause' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'restart' };

export const LEAD_IN_SECONDS = 5;

export function initialPlayerState(flow: Flow): PlayerState {
  return {
    phase: flow.steps.length ? 'lead-in' : 'complete',
    paused: false,
    stepIndex: 0,
    remaining: LEAD_IN_SECONDS,
    activeSeconds: 0,
    stepsCompleted: 0,
  };
}

function goToStep(state: PlayerState, flow: Flow, index: number, completedCurrent: boolean): PlayerState {
  const stepsCompleted = state.stepsCompleted + (completedCurrent && state.phase === 'holding' ? 1 : 0);
  if (index >= flow.steps.length) {
    return { ...state, phase: 'complete', paused: false, remaining: 0, stepsCompleted };
  }
  const i = Math.max(0, index);
  return { ...state, phase: 'holding', stepIndex: i, remaining: flow.steps[i].holdSeconds, stepsCompleted };
}

export function playerReducer(flow: Flow) {
  return (state: PlayerState, action: PlayerAction): PlayerState => {
    switch (action.type) {
      case 'tick': {
        if (state.paused || state.phase === 'complete') return state;
        const remaining = state.remaining - action.seconds;
        const activeSeconds = state.phase === 'holding' ? state.activeSeconds + action.seconds : state.activeSeconds;
        if (remaining > 0) return { ...state, remaining, activeSeconds };
        if (state.phase === 'lead-in') return goToStep({ ...state, activeSeconds }, flow, 0, false);
        return goToStep({ ...state, activeSeconds }, flow, state.stepIndex + 1, true);
      }
      case 'toggle-pause':
        return state.phase === 'complete' ? state : { ...state, paused: !state.paused };
      case 'next':
        if (state.phase === 'complete') return state;
        if (state.phase === 'lead-in') return goToStep(state, flow, 0, false);
        return goToStep(state, flow, state.stepIndex + 1, false);
      case 'prev':
        if (state.phase === 'lead-in') return state;
        if (state.phase === 'complete') return goToStep(state, flow, flow.steps.length - 1, false);
        return goToStep(state, flow, state.phase === 'holding' ? state.stepIndex - 1 : 0, false);
      case 'restart':
        return initialPlayerState(flow);
    }
  };
}
