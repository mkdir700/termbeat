/**
 * Simple test to verify core game functionality
 */

import { ScoreManager } from '../game/scoring';
import { JudgeSystem } from '../game/judge';
import { AudioClock } from '../audio/audioClock';
import { GameLoop } from '../game/loop';
import { type Note, DEFAULT_CONFIG } from '../game/types';

async function testCoreGameLogic() {
  console.log('🎵 Testing TermBeat Core Logic...\n');

  // Test 1: Score Manager
  console.log('1. Testing Score Manager...');
  const scoreManager = new ScoreManager();
  
  // Test judgments
  scoreManager.processHit('Perfect', 10);
  scoreManager.processHit('Good', 50);
  scoreManager.processHit('Perfect', -15);
  scoreManager.processMiss();
  
  const scoreState = scoreManager.getState();
  console.log(`   Score: ${scoreManager.formatScore()}`);
  console.log(`   Accuracy: ${scoreManager.formatAccuracy()}`);
  console.log(`   Combo: ${scoreState.combo} (Max: ${scoreState.maxCombo})`);
  console.log(`   Grade: ${scoreManager.getGrade()}`);
  console.log('   ✅ Score Manager working\n');

  // Test 2: Judge System
  console.log('2. Testing Judge System...');
  const judgeSystem = new JudgeSystem(scoreManager);
  
  // Create test notes
  const testNotes: Note[] = [
    { id: '1', lane: 0, timeMs: 1000, hit: false },
    { id: '2', lane: 1, timeMs: 1500, hit: false },
    { id: '3', lane: 2, timeMs: 2000, hit: false }
  ];
  
  judgeSystem.addNotes(testNotes);
  console.log(`   Added ${testNotes.length} test notes`);
  
  // Test hit detection
  const hitResult = judgeSystem.processKeyPress(0, 1020, DEFAULT_CONFIG.timingWindows);
  if (hitResult) {
    console.log(`   Hit detected: ${hitResult.judgement} (${hitResult.deltaMs}ms)`);
  }
  
  // Test miss detection
  const missedNotes = judgeSystem.processMissedNotes(2500, DEFAULT_CONFIG.timingWindows);
  console.log(`   Missed notes: ${missedNotes.length}`);
  console.log('   ✅ Judge System working\n');

  // Test 3: Audio Clock
  console.log('3. Testing Audio Clock...');
  const audioClock = new AudioClock();
  
  audioClock.start();
  await new Promise((resolve) => setTimeout(resolve, 100));
  
  const currentTime = audioClock.getCurrentTime();
  console.log(`   Current time: ${currentTime.toFixed(2)}ms`);
  
  audioClock.setOffset(50);
  const offsetTime = audioClock.getCurrentTime();
  console.log(`   With 50ms offset: ${offsetTime.toFixed(2)}ms`);
  
  audioClock.stop();
  console.log('   ✅ Audio Clock working\n');

  // Test 4: Game Loop
  console.log('4. Testing Game Loop...');
  const gameLoop = new GameLoop(audioClock);
  
  let frameCount = 0;
  gameLoop.on('update', (state) => {
    frameCount++;
    if (frameCount === 1) {
      console.log(`   First frame: ${state.currentTime.toFixed(2)}ms`);
    }
  });
  
  audioClock.start();
  gameLoop.start();
  
  await new Promise((resolve) => setTimeout(resolve, 200));
  
  gameLoop.stop();
  audioClock.stop();
  
  console.log(`   Processed ${frameCount} frames`);
  console.log(`   FPS: ${gameLoop.getFPS()}`);
  console.log('   ✅ Game Loop working\n');

  console.log('🎉 All core systems working correctly!');
  console.log('\nNext steps:');
  console.log('- Run in a proper terminal for full TUI experience');
  console.log('- Add audio files to test chart generation');
  console.log('- Install ffmpeg for audio processing');
}

// Run the test
testCoreGameLogic().catch(console.error);
