/**
 * Main App component for TermBeat TUI
 */

import React, { useReducer, useEffect } from "react";
import { Box, Text } from "ink";
import { GameStateMachine, type GameStateData } from "../game/stateMachine";
import type { GameState, GameConfig } from "../game/types";
import { SelectAudioView } from "./SelectAudioView";
import { AnalyzingView } from "./AnalyzingView";
import { ReadyView } from "./ReadyView";
import { GameView } from "./GameView";
// import { ResultView } from './ResultView.js';
import { MESSAGES } from "../game/constants";
import { logger } from "../utils/logger";

interface AppProps {
  stateMachine: GameStateMachine;
  config: GameConfig;
  onExit: () => void;
  initialAudioPath?: string; // Optional initial audio file to play
}

// Combined state for atomic updates
interface AppState {
  gameState: GameState;
  stateData: GameStateData;
}

// Action type for state updates
type AppAction = {
  type: "STATE_CHANGE";
  gameState: GameState;
  stateData: GameStateData;
};

// Reducer for atomic state updates
function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "STATE_CHANGE":
      return {
        gameState: action.gameState,
        stateData: action.stateData,
      };
    default:
      return state;
  }
}

export const App: React.FC<AppProps> = ({
  stateMachine,
  config,
  onExit,
  initialAudioPath,
}) => {
  // Use reducer for atomic state updates
  const [state, dispatch] = useReducer(appReducer, {
    gameState: stateMachine.getState(),
    stateData: stateMachine.getData(),
  });

  const { gameState, stateData } = state;

  logger.debug("ui", "App component initialized", {
    initialState: gameState,
    config: config.difficulty,
    initialAudioPath,
  });

  useEffect(() => {
    // Listen to state machine events
    const handleStateChange = (
      newState: GameState,
      oldState: GameState,
      data: GameStateData
    ) => {
      logger.info("ui", "App received state change", {
        from: oldState,
        to: newState,
        dataKeys: Object.keys(data),
      });
      // Atomic state update using reducer
      dispatch({
        type: "STATE_CHANGE",
        gameState: newState,
        stateData: data,
      });
    };

    const handleError = (error: string) => {
      logger.error("ui", "App received error from state machine", { error });
      // Error handling is managed by state machine
    };

    stateMachine.on("stateChange", handleStateChange);
    stateMachine.on("error", handleError);

    // Initialize - if initial audio path provided, go to SelectAudio first, then Analyzing
    if (initialAudioPath) {
      logger.info(
        "ui",
        "Initializing app with initial audio path - transitioning to SelectAudio then Analyzing",
        {
          audioPath: initialAudioPath,
        }
      );
      // First transition to SelectAudio (required by state machine)
      stateMachine.transition("SelectAudio");
      // Then immediately transition to Analyzing with the audio path
      // Use setTimeout to ensure the first transition completes
      setTimeout(() => {
        stateMachine.transition("Analyzing", {
          selectedAudioPath: initialAudioPath,
        });
      }, 0);
    } else {
      logger.info("ui", "Initializing app - transitioning to SelectAudio");
      stateMachine.transition("SelectAudio");
    }

    return () => {
      logger.debug("ui", "App cleanup - removing event listeners");
      stateMachine.off("stateChange", handleStateChange);
      stateMachine.off("error", handleError);
    };
  }, [stateMachine, initialAudioPath]);

  const renderCurrentView = () => {
    switch (gameState) {
      case "Boot":
        return (
          <Box
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
          >
            <Text color="cyan">{MESSAGES.WELCOME}</Text>
            <Text>Loading...</Text>
          </Box>
        );

      case "SelectAudio":
        logger.debug("ui", "Rendering SelectAudioView", {
          error: stateData.error,
        });
        return (
          <SelectAudioView
            onAudioSelected={(audioPath) => {
              logger.info(
                "ui",
                "Audio selected in App, transitioning to Analyzing",
                { audioPath }
              );
              stateMachine.transition("Analyzing", {
                selectedAudioPath: audioPath,
              });
            }}
            onExit={onExit}
            error={stateData.error}
          />
        );

      case "Analyzing":
        logger.debug("ui", "Rendering AnalyzingView", {
          audioPath: stateData.selectedAudioPath,
          progress: stateData.analysisProgress,
        });
        if (!stateData.selectedAudioPath) {
          logger.error("ui", "Analyzing state missing selectedAudioPath", {
            stateKeys: Object.keys(stateData),
          });
          return (
            <Box
              flexDirection="column"
              alignItems="center"
              justifyContent="center"
            >
              <Text color="red">{MESSAGES.ERROR_GENERIC}</Text>
            </Box>
          );
        }
        return (
          <AnalyzingView
            audioPath={stateData.selectedAudioPath}
            progress={stateData.analysisProgress ?? 0}
            onComplete={(chart) => {
              logger.info(
                "ui",
                "Analysis completed in App, transitioning to Ready",
                {
                  chartNotes: chart.notes.length,
                }
              );
              stateMachine.transition("Ready", { chart });
            }}
            onError={(error) => {
              logger.error("ui", "Analysis error in App", { error });
              stateMachine.setError(error);
            }}
            onCancel={() => {
              logger.info(
                "ui",
                "Analysis cancelled in App, returning to SelectAudio"
              );
              stateMachine.transition("SelectAudio");
            }}
            config={config}
          />
        );

      case "Ready":
        if (!stateData.chart) {
          logger.error("ui", "Ready state missing chart data", {
            stateKeys: Object.keys(stateData),
          });
          return (
            <Box
              flexDirection="column"
              alignItems="center"
              justifyContent="center"
            >
              <Text color="red">{MESSAGES.ERROR_GENERIC}</Text>
            </Box>
          );
        }
        return (
          <ReadyView
            chart={stateData.chart}
            countdown={stateData.readyCountdown ?? 0}
            config={config}
            onStart={() => {
              // Transition handled by state machine countdown
            }}
            onCancel={() => {
              stateMachine.transition("SelectAudio");
            }}
          />
        );

      case "Playing":
      case "Paused":
        if (!stateData.chart) {
          logger.error("ui", "Playing state missing chart data", {
            stateKeys: Object.keys(stateData),
          });
          return (
            <Box
              flexDirection="column"
              alignItems="center"
              justifyContent="center"
            >
              <Text color="red">{MESSAGES.ERROR_GENERIC}</Text>
            </Box>
          );
        }
        return (
          <GameView
            chart={stateData.chart}
            config={config}
            onComplete={() => {
              logger.info("ui", "Game completed, transitioning to Result");
              stateMachine.transition("Result");
            }}
            onPause={() => {
              logger.info("ui", "Game paused");
              stateMachine.transition("Paused");
            }}
            onExit={() => {
              logger.info("ui", "Exiting game, returning to SelectAudio");
              stateMachine.transition("SelectAudio");
            }}
          />
        );

      case "Result":
        return (
          <Box
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
          >
            <Text color="green">Result View - Coming Soon!</Text>
            <Text>Final Score: {stateData.stats?.score}</Text>
            <Text color="gray">Press Esc to go back</Text>
          </Box>
        );

      default:
        return (
          <Box>
            <Text color="red">Unknown game state: {gameState}</Text>
          </Box>
        );
    }
  };

  return (
    <Box flexDirection="column" width="100%" height="100%">
      {renderCurrentView()}
    </Box>
  );
};
