/**
 * Main game view - displays falling notes and handles gameplay
 */

import React, { useEffect, useState, useRef } from "react";
import { Box, Text, useInput, useStdout, type Key } from "ink";
import { GameLoop } from "../game/loop";
import { JudgeSystem } from "../game/judge";
import { ScoreManager } from "../game/scoring";
import { AudioClock } from "../audio/audioClock";
import { createPCMPlayer } from "../audio/pcmPlayer";
import type {
  Chart,
  GameConfig,
  Lane,
  LANE_KEYS,
  KEY_LANES,
} from "../game/types";
import { VISUAL, GAME_DIMENSIONS } from "../game/constants";
import { logger } from "../utils/logger";

interface GameViewProps {
  chart: Chart;
  config: GameConfig;
  onComplete: () => void;
  onPause: () => void;
  onExit: () => void;
}

interface VisibleNote {
  id: string;
  lane: Lane;
  position: number; // 0-100, where 100 is at hit line
}

export const GameView: React.FC<GameViewProps> = ({
  chart,
  config,
  onComplete,
  onPause,
  onExit,
}) => {
  // Game systems
  const audioClockRef = useRef<AudioClock | null>(null);
  const gameLoopRef = useRef<GameLoop | null>(null);
  const judgeRef = useRef<JudgeSystem | null>(null);
  const scoreManagerRef = useRef<ScoreManager | null>(null);
  const audioPlayerRef = useRef<ReturnType<typeof createPCMPlayer> | null>(
    null
  );

  // Game state
  const [currentTime, setCurrentTime] = useState(0);
  const [visibleNotes, setVisibleNotes] = useState<VisibleNote[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lastJudgement, setLastJudgement] = useState<string | null>(null);
  const [fps, setFps] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [laneFlash, setLaneFlash] = useState<Set<Lane>>(new Set());

  // Get stdout for screen clearing
  const { stdout } = useStdout();

  // Clear screen on mount for fullscreen display
  useEffect(() => {
    // Clear screen and move cursor to top-left
    stdout?.write("\x1b[2J\x1b[H");
  }, [stdout]);

  // Initialize game systems
  useEffect(() => {
    logger.info("ui", "GameView initializing", {
      noteCount: chart.notes.length,
      difficulty: config.difficulty,
    });

    // Create game systems
    const audioClock = new AudioClock();
    audioClock.setOffset(config.offsetMs);
    audioClockRef.current = audioClock;

    const scoreManager = new ScoreManager();
    scoreManagerRef.current = scoreManager;

    const judge = new JudgeSystem(scoreManager);
    judge.addNotes(chart.notes);
    judgeRef.current = judge;

    logger.debug("ui", "GameView notes loaded", {
      totalNotes: chart.notes.length,
      firstNote: chart.notes[0],
      pendingCount: judge.getPendingCount(),
    });

    const gameLoop = new GameLoop(audioClock);
    gameLoopRef.current = gameLoop;

    // Create audio player
    const audioPlayer = createPCMPlayer({
      sampleRate: chart.audio.sampleRate,
      channels: chart.audio.channels,
      bitDepth: 16,
    });
    audioPlayerRef.current = audioPlayer;

    // Setup game loop update handler
    gameLoop.on("update", (loopState) => {
      const time = loopState.currentTime;
      setCurrentTime(time);
      setFps(loopState.fps);

      // Update visible notes
      const visible: VisibleNote[] = [];
      for (let lane = 0; lane < 6; lane++) {
        const laneNotes = judge.getPendingNotes(lane as Lane);
        for (const note of laneNotes) {
          const timeUntilHit = note.timeMs - time;
          if (timeUntilHit <= config.travelMs && timeUntilHit >= -100) {
            const position = 100 - (timeUntilHit / config.travelMs) * 100;
            visible.push({
              id: note.id,
              lane: note.lane,
              position: Math.max(0, Math.min(100, position)),
            });
          }
        }
      }

      // Debug log every 60 frames (once per second)
      if (loopState.frameCount % 60 === 0) {
        logger.debug("ui", "GameView update", {
          time,
          visibleCount: visible.length,
          pendingCount: judge.getPendingCount(),
          travelMs: config.travelMs,
        });
      }

      setVisibleNotes(visible);

      // Check for missed notes
      judge.processMissedNotes(time, config.timingWindows);

      // Update score display
      const scoreState = scoreManager.getState();
      setScore(scoreState.score);
      setCombo(scoreState.combo);

      // Check if song is complete
      if (time >= chart.audio.lengthMs && judge.getPendingCount() === 0) {
        gameLoop.stop();
        audioClock.stop();
        audioPlayer.stop();
        logger.info("ui", "Game completed", { finalScore: scoreState.score });
        onComplete();
      }
    });

    // Start game
    audioClock.start();
    gameLoop.start();
    // Note: Audio playback would start here in production
    // audioPlayer.play();

    logger.info("ui", "GameView started");

    // Cleanup
    return () => {
      logger.info("ui", "GameView cleanup");
      gameLoop.stop();
      audioClock.stop();
      if (audioPlayer) {
        audioPlayer.stop();
      }
    };
  }, [chart, config, onComplete]);

  // Handle keyboard input
  useInput((input: string, key: Key) => {
    if (
      !judgeRef.current ||
      !scoreManagerRef.current ||
      !audioClockRef.current
    ) {
      return;
    }

    // Pause/Exit controls
    if (key.escape) {
      if (isPaused) {
        // Resume
        gameLoopRef.current?.resume();
        audioClockRef.current.start();
        audioPlayerRef.current?.play();
        setIsPaused(false);
        logger.info("ui", "Game resumed");
      } else {
        // Pause
        gameLoopRef.current?.pause();
        audioClockRef.current.pause();
        audioPlayerRef.current?.pause();
        setIsPaused(true);
        logger.info("ui", "Game paused");
      }
      return;
    }

    if (key.return && isPaused) {
      // Exit to menu
      onExit();
      return;
    }

    if (isPaused) {
      return;
    }

    // Map key to lane
    const laneKeys: Record<string, Lane> = {
      s: 0,
      d: 1,
      f: 2,
      h: 3,
      j: 4,
      k: 5,
    };

    const lane = laneKeys[input.toLowerCase()];
    if (lane !== undefined) {
      // Flash lane
      setLaneFlash((prev) => new Set(prev).add(lane));
      setTimeout(() => {
        setLaneFlash((prev) => {
          const next = new Set(prev);
          next.delete(lane);
          return next;
        });
      }, 100);

      // Process hit
      const time = audioClockRef.current.getCurrentTime();
      const result = judgeRef.current.processKeyPress(
        lane,
        time,
        config.timingWindows
      );

      if (result) {
        setLastJudgement(result.judgement);
        setTimeout(() => setLastJudgement(null), 500);
        logger.debug("ui", "Note hit", {
          lane,
          judgement: result.judgement,
          delta: result.deltaMs,
        });
      }
    }
  });

  // Render lane
  const renderLane = (lane: Lane) => {
    const keyLanes: Record<Lane, string> = {
      0: "S",
      1: "D",
      2: "F",
      3: "H",
      4: "J",
      5: "K",
    };

    const laneNotes = visibleNotes.filter((n) => n.lane === lane);
    const isFlashing = laneFlash.has(lane);

    return (
      <Box key={lane} flexDirection="column" width={10} height={20} marginX={1}>
        {/* Lane header */}
        <Box justifyContent="center">
          <Text color={isFlashing ? "yellow" : "cyan"} bold>
            {keyLanes[lane]}
          </Text>
        </Box>

        {/* Note track */}
        <Box flexDirection="column" height={16}>
          {Array.from({ length: 16 }).map((_, row) => {
            // Notes move from top (row=0, position=0) to bottom (row=15, position=100)
            const rowPosition = (row / 15) * 100;
            const noteAtRow = laneNotes.find(
              (n) => Math.abs(n.position - rowPosition) < 6
            );

            return (
              <Box key={row} justifyContent="center">
                <Text color={noteAtRow ? "cyan" : "gray"}>
                  {noteAtRow ? VISUAL.NOTE_CHAR : VISUAL.LANE_SEPARATOR}
                </Text>
              </Box>
            );
          })}
        </Box>

        {/* Hit line */}
        <Box justifyContent="center">
          <Text color="white" bold>
            {VISUAL.HIT_LINE_CHAR}
          </Text>
        </Box>
      </Box>
    );
  };

  // Format time display
  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  // Get judgement color
  const getJudgementColor = (judgement: string) => {
    switch (judgement) {
      case "Perfect":
        return "cyan";
      case "Good":
        return "yellow";
      case "Miss":
        return "red";
      default:
        return "white";
    }
  };

  // Main render
  return (
    <Box flexDirection="column" padding={1} minHeight="100%">
      {/* Header - Score and Info */}
      <Box justifyContent="space-between" marginBottom={1}>
        <Box>
          <Text color="cyan" bold>
            Score:{" "}
          </Text>
          <Text color="white">{score.toLocaleString()}</Text>
        </Box>
        <Box>
          <Text color="green" bold>
            Combo:{" "}
          </Text>
          <Text color="white">{combo}</Text>
        </Box>
        <Box>
          <Text color="gray">
            {formatTime(currentTime)} / {formatTime(chart.audio.lengthMs)}
          </Text>
        </Box>
        <Box>
          <Text color="gray">FPS: {fps}</Text>
        </Box>
      </Box>

      {/* Game lanes */}
      <Box justifyContent="center">
        {[0, 1, 2, 3, 4, 5].map((lane) => renderLane(lane as Lane))}
      </Box>

      {/* Judgement feedback - positioned near hit line for better visibility */}
      {lastJudgement && (
        <Box justifyContent="center" marginTop={1}>
          <Text color={getJudgementColor(lastJudgement)} bold>
            {lastJudgement}!
          </Text>
        </Box>
      )}

      {/* Controls hint */}
      <Box justifyContent="center" marginTop={1}>
        <Text color="gray">
          {isPaused
            ? "PAUSED - ESC: Resume | Enter: Exit"
            : "ESC: Pause | S D F H J K: Hit notes"}
        </Text>
      </Box>

      {/* Pause overlay */}
      {isPaused && (
        <Box
          position="absolute"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
        >
          <Text color="yellow" bold>
            ⏸ PAUSED
          </Text>
        </Box>
      )}
    </Box>
  );
};
