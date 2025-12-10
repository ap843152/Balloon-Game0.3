import React, { useEffect, useRef, useState, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { LucideWind, LucidePlay, LucideFlame, LucideVolume2, LucideVolumeX, LucideAward, LucideCopy, LucideCheck, LucideArrowRight, LucideRotateCcw, LucideFlag, LucideTv, LucideHome, LucidePause } from "lucide-react";

// --- Types & Interfaces ---
declare global {
  interface Window {
    Matter: any;
    AudioContext: typeof AudioContext;
    webkitAudioContext: typeof AudioContext;
  }
}

// Matter.js aliases
const Engine = window.Matter.Engine;
const Render = window.Matter.Render;
const Runner = window.Matter.Runner;
const World = window.Matter.World;
const Bodies = window.Matter.Bodies;
const Body = window.Matter.Body;
const Composite = window.Matter.Composite;
const Events = window.Matter.Events;
const Vector = window.Matter.Vector;

// --- Game Configuration ---
const COLORS = {
  sky: "linear-gradient(180deg, #87CEEB 0%, #E0F7FA 100%)",
  nightSky: "linear-gradient(180deg, #0D1B2A 0%, #1B263B 100%)",
  sunsetSky: "linear-gradient(180deg, #FF7E5F 0%, #FEB47B 100%)",
  stormSky: "linear-gradient(180deg, #37474F 0%, #455A64 100%)", // New Storm Theme
  balloon: "#FF6B6B",
  basket: "#8D6E63",
  target: "#43A047", 
  targetStroke: "#FFFFFF",
  spike: "#D32F2F", 
  platform: "#795548",
  text: "#333",
  flame: "#FF9800",
  sugarApple: "#8BC34A",
  rice: "#FDD835",
  ocean: "#0288D1",
  rock: "#757575",
  wood: "#795548",
  cloud: "#B0BEC5",
  enemy: "#546E7A"
};

// --- Offline Data ---
const WIN_QUOTES = [
  "風平浪靜，完美降落。",
  "順風而行，自在飛翔。",
  "高度決定視野，方向決定未來。",
  "乘風破浪，抵達彼岸。",
  "心如止水，穩穩著陸。",
  "台東的風，溫柔地托住你。",
  "不是風在動，是心在動。",
  "飛得越高，看得越遠。",
  "掌握氣流，就能掌握命運。",
  "最美的風景，是降落的那一刻。"
];

// --- Audio System ---
class AudioManager {
  ctx: AudioContext | null = null;
  masterGain: GainNode | null = null;
  burnerNode: GainNode | null = null;
  isMuted: boolean = false;

  init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContextClass();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    this.masterGain.gain.value = 0.5; // Master volume
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.5, this.ctx.currentTime, 0.1);
    }
    return this.isMuted;
  }

  createBurnerSound() {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = 2 * this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = buffer;
    whiteNoise.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    const gain = this.ctx.createGain();
    gain.gain.value = 0; 
    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    whiteNoise.start();
    this.burnerNode = gain;
  }

  setBurnerVolume(active: boolean) {
    if (!this.burnerNode || !this.ctx) return;
    const target = active ? 0.8 : 0;
    this.burnerNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
  }

  playWinSound() {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.frequency.setValueAtTime(440, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.5);
  }

  playCrashSound() {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.masterGain);
      
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(100, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(10, this.ctx.currentTime + 0.3);
      
      gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
      
      osc.start();
      osc.stop(this.ctx.currentTime + 0.3);
  }

  playCompleteSound() {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
          const osc = this.ctx!.createOscillator();
          const gain = this.ctx!.createGain();
          osc.connect(gain);
          gain.connect(this.masterGain!);
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0, now);
          gain.gain.linearRampToValueAtTime(0.3, now + i * 0.1 + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.1 + 0.5);
          osc.start(now + i * 0.1);
          osc.stop(now + i * 0.1 + 0.5);
      });
  }
}

const audioManager = new AudioManager();

// --- Helper Functions for Objects ---

const createSpike = (x: number, y: number, angle = 0, scale = 1) => {
    return Bodies.polygon(x, y, 3, 15 * scale, {
        isStatic: true,
        angle: angle, 
        render: { fillStyle: COLORS.spike },
        label: "Spike"
    });
};

const createLandingPad = (x: number, y: number, width: number) => {
    const pad = Bodies.rectangle(x, y, width, 20, {
        isStatic: true,
        render: { 
            fillStyle: COLORS.target,
            strokeStyle: COLORS.targetStroke,
            lineWidth: 3
        },
        label: "Target"
    });
    
    // Decoration
    const pole = Bodies.rectangle(x + width/2 - 10, y - 25, 4, 30, {
        isStatic: true,
        render: { fillStyle: "#555" },
        label: "Decoration" 
    });
    const flag = Bodies.polygon(x + width/2 - 2, y - 35, 3, 10, {
        isStatic: true,
        angle: Math.PI / 2,
        render: { fillStyle: "#D32F2F" },
        label: "Decoration"
    });

    return [pad, pole, flag];
};

const createPatrol = (x: number, y: number, r: number, range: number, speed: number, axis: 'x' | 'y' = 'x') => {
    return Bodies.circle(x, y, r, {
        isStatic: true, // We update position manually
        render: { fillStyle: COLORS.enemy },
        label: "EnemyPatrol",
        plugin: { initialX: x, initialY: y, range, speed, axis }
    });
};

// --- Level Definition ---
interface Level {
  id: number;
  name: string;
  themeType?: 'day' | 'night' | 'sunset' | 'storm';
  createLevel: (width: number, height: number) => any[];
}

const TAITUNG_LEVELS = [
    { name: "鹿野高台", type: "hill" },
    { name: "伯朗大道", type: "rice" },
    { name: "三仙台", type: "arch" },
    { name: "多良車站", type: "rail" },
    { name: "綠島燈塔", type: "island" },
    { name: "蘭嶼拼板舟", type: "island" },
    { name: "卑南文化公園", type: "history" },
    { name: "太麻里曙光", type: "sunset" },
    { name: "初鹿牧場", type: "grass" },
    { name: "池上飯包", type: "rice" },
    { name: "關山親水公園", type: "water" },
    { name: "知本溫泉", type: "mountain" },
    { name: "成功漁港", type: "port" },
    { name: "小野柳", type: "rock" },
    { name: "水往上流", type: "water" },
    { name: "都蘭糖廠", type: "culture" },
    { name: "活水湖", type: "water" },
    { name: "紅葉少棒", type: "history" },
    { name: "東河包子", type: "food" },
    { name: "金針山", type: "flower" },
    { name: "鐵花村", type: "night" },
    { name: "富岡漁港", type: "port" },
    { name: "栗松溫泉", type: "mountain" },
    { name: "加路蘭海岸", type: "art" },
    { name: "豐年祭", type: "culture" },
    { name: "小米酒", type: "food" },
    { name: "月光海岸", type: "night" },
    { name: "伽路蘭", type: "coast" },
    { name: "金崙溫泉", type: "mountain" },
    { name: "鸞山部落", type: "forest" },
    { name: "黑森林", type: "storm_forest" },
    { name: "海岸公路", type: "storm_coast" },
    { name: "南橫公路", type: "storm_mountain" },
    { name: "排灣圖騰", type: "storm_culture" },
    { name: "紅藜田", type: "storm_flower" },
    { name: "颱風之眼", type: "storm_eye" }
];

const generateAllLevels = (): Level[] => {
    return TAITUNG_LEVELS.map((level, index) => {
        return {
            id: index + 1,
            name: level.name,
            themeType: level.type.includes('storm') ? 'storm' : (level.type === 'night' ? 'night' : (level.type === 'sunset' ? 'sunset' : 'day')),
            createLevel: (w, h) => {
                const bodies: any[] = [];
                const centerX = w * 0.5;
                const groundY = h + 20;
                
                // Helper constants for layout
                const calmZoneY = h * 0.75; // Safe target zone
                const midWindY = h * 0.5;
                const topWindY = h * 0.2;

                // Unique Logic per Level ID
                switch (index + 1) {
                    // --- Beginner Levels ---
                    case 1: // Luye: Very Simple Tutorial
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Low platform to the right, easy to reach
                         const l1Platform = Bodies.rectangle(w * 0.7, h * 0.85, 200, 40, { isStatic: true, render: { fillStyle: "#7CB342" } });
                         bodies.push(l1Platform);
                         bodies.push(...createLandingPad(w * 0.7, h * 0.85 - 30, 150));
                         bodies.push(Bodies.rectangle(w * 0.3, h * 0.85, 20, 60, { isStatic: true, render: { fillStyle: "#795548" } })); 
                         bodies.push(Bodies.circle(w * 0.3, h * 0.85 - 30, 40, { isStatic: true, render: { fillStyle: "#4CAF50" } })); 
                         break;

                    case 2: // Brown Blvd: Tree obstacle (Fixed: Lowered)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Lowered tree height from 300 to 200, and Y position lower
                         bodies.push(Bodies.rectangle(w * 0.4, h * 0.7, 20, 200, { isStatic: true, render: { fillStyle: "#795548" } }));
                         bodies.push(Bodies.circle(w * 0.4, h * 0.6, 60, { isStatic: true, render: { fillStyle: "#4CAF50" } }));
                         // Target in calm zone
                         bodies.push(...createLandingPad(w * 0.8, calmZoneY, 120));
                         break;

                    case 3: // Sanxiantai
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         bodies.push(Bodies.circle(centerX - 100, h * 0.8, 100, { isStatic: true, render: { fillStyle: "#CFD8DC" } }));
                         bodies.push(Bodies.circle(centerX + 100, h * 0.8, 100, { isStatic: true, render: { fillStyle: "#CFD8DC" } }));
                         bodies.push(...createLandingPad(centerX, h * 0.8 - 110, 100));
                         break;

                    case 4: // Duoliang: High platform (Fixed - Lowered)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Lowered to h * 0.7 to be in calm zone
                         bodies.push(Bodies.rectangle(w * 0.8, h * 0.7, 200, 20, { isStatic: true, render: { fillStyle: "#F44336" } }));
                         bodies.push(...createLandingPad(w * 0.8, h * 0.7 - 25, 100));
                         break;

                    case 5: // Green Island
                         bodies.push(Bodies.rectangle(w * 0.7, h * 0.8, 200, 200, { isStatic: true, render: { fillStyle: "#2E7D32" } }));
                         bodies.push(Bodies.rectangle(w * 0.2, h, 200, 50, { isStatic: true, render: { fillStyle: "#333" } }));
                         bodies.push(...createLandingPad(w * 0.7, h * 0.8 - 110, 100));
                         bodies.push(Bodies.rectangle(centerX, h * 0.95, w, 100, { isStatic: true, render: { fillStyle: COLORS.ocean } }));
                         break;
                    
                    case 8: // Taimali (Fixed)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         bodies.push(Bodies.circle(w * 0.8, h * 0.2, 50, { isStatic: true, render: { fillStyle: "#FFC107" } }));
                         // Simple platform in calm zone
                         bodies.push(Bodies.rectangle(w * 0.8, calmZoneY, 150, 20, { isStatic: true, render: { fillStyle: COLORS.wood } }));
                         bodies.push(...createLandingPad(w * 0.8, calmZoneY - 20, 120));
                         // Obstacle to left, easy to pass
                         bodies.push(Bodies.rectangle(w * 0.4, h * 0.7, 20, 200, { isStatic: true, render: { fillStyle: "#5D4037" } }));
                         break;

                    case 9: // Chulu Ranch (Fixed)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         bodies.push(Bodies.trapezoid(w * 0.3, h * 0.8, 200, 150, 0.5, { isStatic: true, render: { fillStyle: "#8BC34A" } }));
                         // Target low right
                         bodies.push(...createLandingPad(w * 0.8, calmZoneY, 120));
                         break;

                    case 10: // Chishang Rice (Fixed)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Rice fields decorative
                         bodies.push(Bodies.rectangle(w * 0.5, h * 0.85, w, 100, { isStatic: true, render: { fillStyle: "#FDD835" } }));
                         // Target on a small ridge
                         bodies.push(Bodies.rectangle(w * 0.75, calmZoneY + 50, 150, 100, { isStatic: true, render: { fillStyle: "#795548" } }));
                         bodies.push(...createLandingPad(w * 0.75, calmZoneY, 100));
                         break;

                    case 12: // Zhiben (Fixed - Shorten Canyon Walls)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Shortened height from 400 to 250
                         bodies.push(Bodies.rectangle(centerX - 180, h * 0.6, 50, 250, { isStatic: true, render: { fillStyle: "#5D4037" } }));
                         bodies.push(Bodies.rectangle(centerX + 180, h * 0.6, 50, 250, { isStatic: true, render: { fillStyle: "#5D4037" } }));
                         bodies.push(...createLandingPad(centerX, h * 0.8, 100));
                         break;
                    
                    case 15: // Water flowing up
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         bodies.push(Bodies.rectangle(centerX, h * 0.5, 300, 20, { isStatic: true, angle: -0.1, render: { fillStyle: "#4FC3F7" } }));
                         bodies.push(createSpike(centerX, h * 0.9, 0, 2));
                         bodies.push(...createLandingPad(centerX + 150, h * 0.4, 100));
                         break;

                    case 16: // Dulan Sugar Factory (Chimney)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Chimney Obstacle
                         bodies.push(Bodies.rectangle(w * 0.4, h * 0.6, 40, 300, { isStatic: true, render: { fillStyle: "#607D8B" } }));
                         bodies.push(Bodies.rectangle(w * 0.4 - 10, h * 0.35, 10, 50, { isStatic: true, render: { fillStyle: "#795548" } })); // Ladder
                         bodies.push(...createLandingPad(w * 0.8, calmZoneY, 120));
                         break;

                    case 17: // Living Water Lake (Water surface)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Water pool hazard (Visual mostly, but blocks if you go too low)
                         bodies.push(Bodies.rectangle(w * 0.5, h * 0.9, 400, 40, { isStatic: true, render: { fillStyle: COLORS.ocean } }));
                         bodies.push(Bodies.rectangle(w * 0.2, h * 0.7, 50, 150, { isStatic: true, render: { fillStyle: COLORS.rock } }));
                         bodies.push(...createLandingPad(w * 0.85, calmZoneY - 50, 120));
                         break;

                    case 18: // Hongye Baseball
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Giant baseballs/Rocks
                         bodies.push(Bodies.circle(w * 0.3, h * 0.7, 50, { isStatic: true, render: { fillStyle: "#FFF", strokeStyle: "#F00", lineWidth: 2 } }));
                         bodies.push(Bodies.circle(w * 0.5, h * 0.5, 50, { isStatic: true, render: { fillStyle: "#FFF", strokeStyle: "#F00", lineWidth: 2 } }));
                         bodies.push(...createLandingPad(w * 0.85, calmZoneY, 120));
                         break;

                    case 20: // Flower Mountain (Fixed: Safer landing)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Removed ceiling spikes, flattened mountain top for easier landing
                         bodies.push(Bodies.trapezoid(w*0.8, h*0.85, 300, 150, 0.8, { isStatic: true, render: { fillStyle: "#FF9800" } }));
                         // Target ON the mountain flat top
                         bodies.push(...createLandingPad(w*0.8, h*0.75, 100));
                         break;

                    case 21: // Tiehua
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         bodies.push(createPatrol(centerX, h * 0.5, 30, 150, 0.05, 'x'));
                         bodies.push(...createLandingPad(w * 0.9, h * 0.8, 100));
                         break;
                    
                    case 24: // Jialulan (Fixed)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Art sculptures
                         bodies.push(Bodies.rectangle(w * 0.3, h * 0.7, 40, 150, { isStatic: true, angle: 0.2, render: { fillStyle: "#5D4037" } }));
                         bodies.push(Bodies.rectangle(w * 0.5, h * 0.6, 40, 150, { isStatic: true, angle: -0.2, render: { fillStyle: "#5D4037" } }));
                         bodies.push(...createLandingPad(w * 0.85, calmZoneY, 120));
                         break;

                    case 28: // Jialulan: Coastal rocks
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         bodies.push(Bodies.polygon(w*0.3, h*0.8, 5, 60, { isStatic: true, render: { fillStyle: "#757575" } }));
                         bodies.push(Bodies.polygon(w*0.6, h*0.7, 6, 80, { isStatic: true, render: { fillStyle: "#757575" } }));
                         bodies.push(createPatrol(w*0.5, h*0.4, 20, 100, 0.08, 'y')); 
                         bodies.push(...createLandingPad(w * 0.9, h * 0.6, 80));
                         break;
                    
                    case 29: // Jinlun (Fixed)
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         // Bridge overhead (safe to go under)
                         bodies.push(Bodies.rectangle(w * 0.5, h * 0.3, 400, 30, { isStatic: true, render: { fillStyle: "#D32F2F" } }));
                         bodies.push(...createLandingPad(w * 0.8, calmZoneY, 120));
                         break;

                    case 31: // Forest Storm
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         bodies.push(createPatrol(w*0.3, h*0.3, 40, 200, 0.05, 'x'));
                         bodies.push(createPatrol(w*0.7, h*0.6, 40, 200, 0.05, 'x'));
                         bodies.push(...createLandingPad(w*0.9, h*0.8, 100));
                         break;
                    
                    case 36: // Final Starry Night
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         bodies.push(createPatrol(w*0.3, h*0.2, 25, 100, 0.1, 'y'));
                         bodies.push(createPatrol(w*0.5, h*0.8, 25, 100, 0.1, 'y'));
                         bodies.push(createPatrol(w*0.7, h*0.2, 25, 100, 0.1, 'y'));
                         bodies.push(Bodies.rectangle(w*0.9, h*0.5, 50, 10, { isStatic: true, render: { fillStyle: "#FFF" } }));
                         bodies.push(...createLandingPad(w*0.9, h*0.5 - 20, 60));
                         break;

                    // --- Procedural / General Generation for others ---
                    default:
                         bodies.push(Bodies.rectangle(centerX, groundY, w, 60, { isStatic: true, render: { fillStyle: "#333" } }));
                         
                         const isLoopLevel = (index % 4 === 2); 
                         
                         let tx, ty;
                         if (isLoopLevel) {
                             tx = w * 0.15; // Left side
                             ty = calmZoneY; // Force low target
                         } else {
                             tx = w * (0.7 + (Math.sin(index) * 0.2)); 
                             ty = calmZoneY; // Force low target
                         }

                         const obsCount = Math.min(Math.floor(index / 4) + 1, 6); 
                         const seed = index * 99.9;

                         for(let i=0; i<obsCount; i++) {
                             const ox = w * (0.2 + ((Math.sin(seed + i * 13) * 0.5 + 0.5) * 0.6));
                             const oy = h * (0.15 + ((Math.cos(seed + i * 7) * 0.5 + 0.5) * 0.7)); 

                             const distTarget = Vector.magnitude({ x: ox - tx, y: oy - ty });
                             const distStart = Vector.magnitude({ x: ox - 100, y: oy - (h - 150) });
                             
                             if (distTarget > 150 && distStart > 150) {
                                  if (index > 25) {
                                     bodies.push(createPatrol(ox, oy, 25, 100, 0.05, i % 2 === 0 ? 'x' : 'y'));
                                 } else if (index > 15) {
                                     bodies.push(createSpike(ox, oy, 0, 2));
                                 } else {
                                     bodies.push(Bodies.rectangle(ox, oy, 80, 20, { isStatic: true, render: { fillStyle: COLORS.wood } }));
                                 }
                             }
                         }

                         bodies.push(Bodies.rectangle(tx, ty + 20, 120, 20, { isStatic: true, render: { fillStyle: COLORS.wood } }));
                         bodies.push(...createLandingPad(tx, ty, 100));
                         break;
                }

                return bodies;
            }
        };
    });
};

const LEVELS = generateAllLevels();

const BalloonGame = () => {
  const sceneRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<any>(null);
  const renderRef = useRef<any>(null);
  const runnerRef = useRef<any>(null);
  
  // Game Logic Refs
  const isBurningRef = useRef(false);
  const heatRef = useRef(0); // 0 to 1, thermal inertia
  const balloonCompositeRef = useRef<any>(null);
  const windOffsetRef = useRef(0);
  
  // Game State
  const [levelIndex, setLevelIndex] = useState(0);
  const [gameState, setGameState] = useState<"menu" | "playing" | "paused" | "level_won" | "crashed" | "completed" | "ad_playing">("menu");
  const [winMessage, setWinMessage] = useState<string>("");
  const [winCommentary, setWinCommentary] = useState<string>("");
  const [serialCode, setSerialCode] = useState<string>("");
  const [isCopied, setIsCopied] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [adTimer, setAdTimer] = useState(0);

  // Initialize Physics Engine
  useEffect(() => {
    if (!sceneRef.current) return;

    const engine = Engine.create();
    engineRef.current = engine;
    
    engine.gravity.y = 0.5; 

    const render = Render.create({
      element: sceneRef.current,
      engine: engine,
      options: {
        width: window.innerWidth,
        height: window.innerHeight,
        wireframes: false,
        background: "transparent",
        pixelRatio: window.devicePixelRatio,
      },
    });
    renderRef.current = render;

    // Custom Rendering
    Events.on(render, 'afterRender', () => {
        const ctx = render.context;
        const balloon = balloonCompositeRef.current;
        const width = render.canvas.width;
        const height = render.canvas.height;
        
        // 1. Draw Flame (Based on heat or burning state)
        if (balloon && (isBurningRef.current || heatRef.current > 0.3)) {
            const basket = balloon.parts.find((p: any) => p.label === "Basket");
            if (basket) {
                const { x, y } = basket.position;
                ctx.beginPath();
                // Flame size based on real-time burning, residual heat flickers small
                const flameHeight = isBurningRef.current ? 35 : (heatRef.current * 20);
                
                ctx.moveTo(x - 5, y - 15);
                ctx.lineTo(x + 5, y - 15);
                ctx.lineTo(x, y - flameHeight + Math.random() * 5); 
                ctx.fillStyle = isBurningRef.current ? COLORS.flame : "rgba(255, 152, 0, 0.5)";
                ctx.fill();
            }
        }

        // 2. Draw Wind Particles (Layered)
        windOffsetRef.current += 1;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
        const time = Date.now() / 1000;
        
        // Wind Layer Drawing (Same as before)
        ctx.lineWidth = 1;
        for (let i = 0; i < 5; i++) {
            const y = (i * 60 + windOffsetRef.current * 0.2) % (height * 0.33);
            const x = width - ((windOffsetRef.current * 4 + i * 100) % width);
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 60, y); ctx.stroke();
        }
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
            const y = (height * 0.33) + (i * 60 + windOffsetRef.current * 0.5) % (height * 0.33);
            const x = (windOffsetRef.current * 3 + i * 50) % width;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 50, y); ctx.stroke();
        }
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
            const y = (height * 0.66) + (i * 80 + windOffsetRef.current * 0.1) % (height * 0.33);
            const x = (windOffsetRef.current * 1 + i * 150) % width;
            const xOffset = Math.sin(y * 0.01 + time) * 5;
            ctx.beginPath(); ctx.moveTo(x + xOffset, y); ctx.lineTo(x + 20 + xOffset, y); ctx.stroke();
        }
    });

    const runner = Runner.create();
    runnerRef.current = runner;
    Runner.run(runner, engine);
    Render.run(render);

    const handleResize = () => {
      render.canvas.width = window.innerWidth;
      render.canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      Render.stop(render);
      Runner.stop(runner);
      if (render.canvas) render.canvas.remove();
      World.clear(engine.world, false);
      Engine.clear(engine);
    };
  }, [gameState]);

  // Level Setup Logic
  useEffect(() => {
    if (!engineRef.current) return;
    if (gameState !== "playing") return;

    // Reset Heat
    heatRef.current = 0;
    isBurningRef.current = false;

    const engine = engineRef.current;
    const world = engine.world;
    World.clear(world, false);
    Engine.clear(engine);

    const width = window.innerWidth;
    const height = window.innerHeight;

    // Launch Platform (Always at start)
    const platform = Bodies.rectangle(100, height - 100, 120, 20, { 
        isStatic: true, 
        render: { fillStyle: COLORS.platform },
        friction: 1,
        label: "Platform"
    });
    World.add(world, platform);

    // --- Object Generation Logic ---
    const currentLevel = LEVELS[levelIndex];
    const levelBodies = currentLevel.createLevel(width, height);
    World.add(world, levelBodies);

    // Balloon
    const balloonRadius = 30;
    const basketSize = 20;
    const balloonTop = Bodies.circle(0, -35, balloonRadius, {
        density: 0.001, 
        frictionAir: 0.02, 
        restitution: 0.3,
        render: { fillStyle: COLORS.balloon },
        label: "BalloonTop"
    });
    const basket = Bodies.rectangle(0, 10, basketSize, basketSize, {
        density: 0.01,
        render: { fillStyle: COLORS.basket },
        label: "Basket"
    });
    const balloonComposite = Body.create({
        parts: [balloonTop, basket],
        label: "Balloon",
        frictionAir: 0.05
    });
    Body.setPosition(balloonComposite, { x: 100, y: height - 150 });
    balloonCompositeRef.current = balloonComposite;
    World.add(world, balloonComposite);

    // Find Target (if any)
    const target = levelBodies.find((b: any) => b.label === "Target");
    let winTimer = 0;
    
    // --- Collision Events for Spikes ---
    Events.on(engine, "collisionStart", (event: any) => {
        const pairs = event.pairs;
        for (let i = 0; i < pairs.length; i++) {
            const pair = pairs[i];
            const bodyA = pair.bodyA;
            const bodyB = pair.bodyB;
            
            const isBalloonA = bodyA.label === "Balloon" || bodyA.parent.label === "Balloon";
            const isBalloonB = bodyB.label === "Balloon" || bodyB.parent.label === "Balloon";
            const isSpikeA = bodyA.label === "Spike";
            const isSpikeB = bodyB.label === "Spike";
            const isPatrolA = bodyA.label === "EnemyPatrol";
            const isPatrolB = bodyB.label === "EnemyPatrol";

            if ((isBalloonA && (isSpikeB || isPatrolB)) || (isBalloonB && (isSpikeA || isPatrolA))) {
                handleCrash();
            }
        }
    });

    // --- Update Loop (Physics) ---
    const onBeforeUpdate = () => {
        if (!balloonCompositeRef.current || gameState !== "playing") return;

        const balloonComposite = balloonCompositeRef.current;
        const time = engine.timing.timestamp;

        // 0. Update Patrols
        Composite.allBodies(world).forEach((b: any) => {
            if (b.label === "EnemyPatrol" && b.plugin) {
                const { initialX, initialY, range, speed, axis } = b.plugin;
                const offset = Math.sin(time * 0.005 * speed) * range;
                if (axis === 'x') {
                    Body.setPosition(b, { x: initialX + offset, y: initialY });
                } else {
                    Body.setPosition(b, { x: initialX, y: initialY + offset });
                }
            }
        });

        // 1. THERMAL INERTIA LOGIC (Tuned: Slower Lift)
        const HEATING_RATE = 0.015; // Slowed down heating slightly
        const COOLING_RATE = 0.005; 
        const MAX_LIFT_FORCE = 0.0018; // Reduced max lift (was 0.0025) for more control

        if (isBurningRef.current) {
            heatRef.current = Math.min(heatRef.current + HEATING_RATE, 1.0);
        } else {
            heatRef.current = Math.max(heatRef.current - COOLING_RATE, 0.0);
        }

        // Apply lift force based on current heat
        if (heatRef.current > 0) {
             const liftForce = heatRef.current * MAX_LIFT_FORCE * balloonComposite.mass;
             Body.applyForce(balloonComposite, balloonComposite.position, { x: 0, y: -liftForce });
        }

        // 2. Wind Layers Logic (Tuned: Slower Wind)
        const y = balloonComposite.position.y;
        let windForceX = 0;
        
        if (y < height * 0.33) {
            windForceX = -0.0003; // Reduced wind speed (was 0.0006)
        } else if (y < height * 0.66) {
            windForceX = 0.0003;  // Reduced wind speed
        } else {
             windForceX = 0; // Calm Zone
        }

        Body.applyForce(balloonComposite, balloonComposite.position, { x: windForceX * balloonComposite.mass, y: 0 });

        // Stabilization
        Body.setAngle(balloonComposite, 0);
        Body.setAngularVelocity(balloonComposite, 0);

        // 3. STRICT BOUNDARY CHECK
        if (balloonComposite.position.y < -200 || 
            balloonComposite.position.y > height + 80 || 
            balloonComposite.position.x < -50 || 
            balloonComposite.position.x > width + 50) {
            handleCrash();
        }

        // Win Condition
        if (target) {
             const distance = Vector.magnitude(Vector.sub(balloonComposite.position, target.position));
             const speed = balloonComposite.speed;
             const isClose = distance < 60; 
             const isSlow = speed < 1.0;

             if (isClose && isSlow) {
                 winTimer += 16;
             } else {
                 winTimer = 0;
             }

             if (winTimer > 1500) { 
                 handleWin();
             }
        }
    };

    Events.on(engine, "beforeUpdate", onBeforeUpdate);

    return () => {
        Events.off(engine, "beforeUpdate", onBeforeUpdate);
        Events.off(engine, "collisionStart"); 
    };

  }, [levelIndex, gameState]); 

  // --- Handlers ---

  const handleInputStart = useCallback(() => {
      if (gameState === 'paused') return;
      if (!audioManager.ctx) {
          audioManager.init();
          audioManager.createBurnerSound();
      }
      isBurningRef.current = true;
      audioManager.setBurnerVolume(true);
  }, [gameState]);

  const handleInputEnd = useCallback(() => {
      isBurningRef.current = false;
      audioManager.setBurnerVolume(false);
  }, []);

  const handleCrash = () => {
      if (gameState !== "playing") return;
      setGameState("crashed");
      audioManager.playCrashSound();
      audioManager.setBurnerVolume(false);
      isBurningRef.current = false;
      heatRef.current = 0; 
  };

  const retryLevel = () => {
      setGameState("playing");
  };

  const handleSkipLevel = (e: React.MouseEvent) => {
      e.stopPropagation();
      setGameState("ad_playing");
      setAdTimer(3);
      const timer = setInterval(() => {
          setAdTimer((prev) => {
              if (prev <= 1) {
                  clearInterval(timer);
                  setLevelIndex((idx) => (idx + 1) % LEVELS.length);
                  setGameState("playing");
                  return 0;
              }
              return prev - 1;
          });
      }, 1000);
  };

  const handleWin = () => {
      if (gameState === "level_won" || gameState === "completed") return; 

      audioManager.setBurnerVolume(false);
      isBurningRef.current = false;
      heatRef.current = 0;

      const isLastLevel = levelIndex === LEVELS.length - 1;

      if (isLastLevel) {
          setGameState("completed");
          setWinMessage("全數過關！");
          setSerialCode(generateSerialCode());
          audioManager.playCompleteSound();
          setWinCommentary("您已征服台東的風。");
      } else {
          setGameState("level_won");
          setWinMessage("降落成功！");
          audioManager.playWinSound();
          const quote = WIN_QUOTES[Math.floor(Math.random() * WIN_QUOTES.length)];
          setWinCommentary(quote);
      }
  };

  const handlePause = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (gameState === 'playing') {
          setGameState('paused');
          if (runnerRef.current) Runner.stop(runnerRef.current);
          audioManager.setBurnerVolume(false);
      }
  };

  const handleResume = () => {
      if (gameState === 'paused') {
          setGameState('playing');
          if (runnerRef.current) Runner.run(runnerRef.current, engineRef.current);
      }
  };

  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => { 
          if (e.code === "Space") {
              if (gameState === "crashed") {
                  retryLevel();
                  return;
              }
              handleInputStart(); 
          }
      };
      const handleKeyUp = (e: KeyboardEvent) => { if (e.code === "Space") handleInputEnd(); };
      window.addEventListener("keydown", handleKeyDown);
      window.addEventListener("keyup", handleKeyUp);
      return () => {
          window.removeEventListener("keydown", handleKeyDown);
          window.removeEventListener("keyup", handleKeyUp);
      };
  }, [handleInputStart, handleInputEnd, gameState]);

  const toggleMute = (e: React.MouseEvent) => {
      e.stopPropagation();
      const muted = audioManager.toggleMute();
      setIsMuted(muted);
  };

  const generateSerialCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "";
    for (let i = 0; i < 6; i++) { code += chars.charAt(Math.floor(Math.random() * chars.length)); }
    return `TAITUNG-MASTER-${code}`;
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(serialCode).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    });
  };

  const nextLevel = () => {
      setLevelIndex((prev) => (prev + 1) % LEVELS.length);
      setGameState("playing");
      setWinMessage("");
      setWinCommentary("");
  };

  const resetGame = () => {
      setLevelIndex(0);
      setGameState("playing");
  };

  const currentTheme = gameState === "playing" ? LEVELS[levelIndex].themeType : 'day';
  let bgStyle = COLORS.sky;
  if (currentTheme === 'night') bgStyle = COLORS.nightSky;
  else if (currentTheme === 'sunset') bgStyle = COLORS.sunsetSky;
  else if (currentTheme === 'storm') bgStyle = COLORS.stormSky;

  return (
    <div 
        style={{ 
            width: "100%", 
            height: "100vh", 
            background: bgStyle, 
            position: "relative",
            overflow: "hidden",
            userSelect: "none",
            fontFamily: "'Microsoft JhengHei', sans-serif"
        }}
        onMouseDown={handleInputStart}
        onMouseUp={handleInputEnd}
        onMouseLeave={handleInputEnd}
        onTouchStart={(e) => { e.preventDefault(); handleInputStart(); }}
        onTouchEnd={(e) => { e.preventDefault(); handleInputEnd(); }}
        onTouchCancel={handleInputEnd}
    >
        <div ref={sceneRef} style={{ position: "absolute", top: 0, left: 0 }} />

        {/* Top Controls */}
        {(gameState === "playing") && (
            <div style={{ position: "absolute", top: 10, right: 10, zIndex: 50 }}>
                <button 
                    onClick={handlePause}
                    onTouchStart={(e) => e.stopPropagation()}
                    style={{
                        background: "rgba(255,255,255,0.5)",
                        border: "none",
                        borderRadius: "50%",
                        padding: "10px",
                        cursor: "pointer"
                    }}
                >
                    <LucidePause size={24} color="#333" />
                </button>
            </div>
        )}

        {/* HUD */}
        {gameState === 'playing' && (
            <div style={{ position: "absolute", top: 20, width: "100%", textAlign: "center", pointerEvents: "none" }}>
                <h1 style={{ 
                    fontFamily: "'Microsoft JhengHei', sans-serif", 
                    fontSize: "1.2rem", 
                    margin: 0, 
                    color: (currentTheme === 'night' || currentTheme === 'storm') ? '#FFF' : '#333',
                    letterSpacing: "2px",
                    textShadow: "0 1px 2px rgba(255,255,255,0.3)"
                }}>
                    {`第 ${levelIndex + 1} 關: ${LEVELS[levelIndex].name}`}
                </h1>
                {/* Heat Gauge (Optional, simple visual) */}
                 <div style={{ 
                     width: "200px", 
                     height: "6px", 
                     background: "rgba(255,255,255,0.3)", 
                     margin: "10px auto", 
                     borderRadius: "3px",
                     overflow: "hidden" 
                 }}>
                     <div style={{ 
                         width: `${heatRef.current * 100}%`, 
                         height: "100%", 
                         background: COLORS.flame,
                         transition: "width 0.1s linear"
                     }} />
                 </div>
            </div>
        )}

        {/* Pause Menu */}
        {gameState === 'paused' && (
             <div style={{
                position: "absolute",
                top: 0, left: 0, right: 0, bottom: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(0,0,0,0.6)",
                backdropFilter: "blur(5px)",
                zIndex: 100
            }}>
                <h2 style={{ color: "white", fontSize: "2rem", marginBottom: "30px" }}>暫停</h2>
                <div style={{ display: 'flex', gap: '20px' }}>
                    <button onClick={() => setGameState('menu')} onTouchStart={(e) => e.stopPropagation()} style={menuBtnStyle} title="回主頁">
                        <LucideHome size={32} />
                    </button>
                    <button onClick={toggleMute} onTouchStart={(e) => e.stopPropagation()} style={menuBtnStyle} title="聲音">
                        {isMuted ? <LucideVolumeX size={32} /> : <LucideVolume2 size={32} />}
                    </button>
                    <button onClick={() => { setGameState('playing'); if(runnerRef.current) Runner.run(runnerRef.current, engineRef.current); }} onTouchStart={(e) => e.stopPropagation()} style={menuBtnStyle} title="重來">
                         <LucideRotateCcw size={32} />
                    </button>
                    <button onClick={handleResume} onTouchStart={(e) => e.stopPropagation()} style={{...menuBtnStyle, background: COLORS.balloon, color: 'white'}} title="繼續">
                        <LucidePlay size={32} />
                    </button>
                </div>
            </div>
        )}

        {/* Menu Screen */}
        {gameState === "menu" && (
             <div style={{
                position: "absolute",
                top: 0, left: 0, right: 0, bottom: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(255,255,255,0.8)",
                backdropFilter: "blur(5px)",
                zIndex: 10
            }}>
                <h1 style={{ fontSize: "3rem", marginBottom: "1rem", color: COLORS.text }}>熱氣球挑戰</h1>
                <p style={{ fontSize: "1.2rem", fontStyle: "italic", marginBottom: "2rem" }}>台東 36 關大冒險</p>
                <div style={{ marginBottom: "2rem", textAlign: "center", color: "#555" }}>
                   <p>按住 空白鍵 或 點擊螢幕 上升</p>
                   <p>注意：飛出畫面即墜毀</p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', width: '250px' }}>
                    <button 
                        onClick={() => {
                            handleInputStart(); // Init audio
                            setGameState("playing");
                        }}
                        onTouchStart={(e) => {
                            e.stopPropagation();
                            handleInputStart(); // Init audio
                            setGameState("playing");
                        }}
                        style={{
                            padding: "15px",
                            fontSize: "1.3rem",
                            background: COLORS.balloon,
                            color: "white",
                            border: "none",
                            borderRadius: "50px",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "10px",
                            boxShadow: "0 4px 15px rgba(0,0,0,0.2)"
                        }}
                    >
                        <LucidePlay /> 開始旅程
                    </button>
                </div>
            </div>
        )}

        {/* Crashed Screen */}
        {gameState === "crashed" && (
            <div 
                onClick={retryLevel}
                style={{
                    position: "absolute",
                    top: 0, left: 0, right: 0, bottom: 0,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(0,0,0,0.8)",
                    zIndex: 20,
                    color: "white",
                    cursor: "pointer" // Make whole screen clickable
                }}
            >
                <h2 style={{ fontSize: "3rem", margin: "0 0 20px 0", color: "#FF5252" }}>墜毀！</h2>
                <p style={{ fontSize: "1.2rem", color: "#ccc", marginBottom: "30px" }}>點擊任意處或按下空白鍵重試</p>
                
                <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
                    <button 
                        onClick={(e) => { e.stopPropagation(); retryLevel(); }}
                        onTouchStart={(e) => e.stopPropagation()}
                        style={{
                            padding: "15px 40px",
                            fontSize: "1.2rem",
                            background: "white",
                            color: "#333",
                            border: "none",
                            borderRadius: "30px",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "10px"
                        }}
                    >
                        <LucideRotateCcw /> 重試
                    </button>
                    
                    <button 
                        onClick={handleSkipLevel}
                        onTouchStart={(e) => e.stopPropagation()}
                        style={{
                            padding: "15px 40px",
                            fontSize: "1.2rem",
                            background: "transparent",
                            border: "2px solid rgba(255,255,255,0.5)",
                            color: "#eee",
                            borderRadius: "30px",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "10px"
                        }}
                    >
                        <LucideTv size={20} /> 看廣告跳過此關
                    </button>
                </div>
            </div>
        )}

        {/* Ad Playing Screen */}
        {gameState === "ad_playing" && (
            <div style={{
                position: "absolute",
                top: 0, left: 0, right: 0, bottom: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                background: "#000",
                zIndex: 100,
                color: "white"
            }}>
                <LucideTv size={48} style={{ marginBottom: "20px" }} />
                <h2>廣告播放中...</h2>
                <p>跳過關卡還剩 {adTimer} 秒</p>
            </div>
        )}

        {/* Level Won Screen */}
        {gameState === "level_won" && (
            <div style={{
                position: "absolute",
                top: 0, left: 0, right: 0, bottom: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(255,255,255,0.9)",
                zIndex: 20,
                animation: "fadeIn 0.3s"
            }}>
                <div style={{ color: COLORS.target, marginBottom: "10px" }}><LucideFlag size={48} /></div>
                <h2 style={{ fontSize: "3rem", margin: "0 0 20px 0", color: COLORS.target }}>{winMessage}</h2>
                <div style={{ padding: "20px", maxWidth: "80%", textAlign: "center", fontStyle: "italic", fontSize: "1.5rem", color: "#555" }}>
                    {`"${winCommentary}"`}
                </div>
                <button 
                    onClick={nextLevel}
                    onTouchStart={(e) => e.stopPropagation()}
                    style={{
                        marginTop: "30px",
                        padding: "15px 40px",
                        fontSize: "1.2rem",
                        background: "#333",
                        color: "white",
                        border: "none",
                        borderRadius: "30px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px"
                    }}
                >
                    下一關 <LucideArrowRight />
                </button>
            </div>
        )}

        {/* Game Completed Screen */}
        {gameState === "completed" && (
            <div style={{
                position: "absolute",
                top: 0, left: 0, right: 0, bottom: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(255,255,255,0.95)",
                zIndex: 30,
                animation: "fadeIn 0.5s",
                padding: "20px"
            }}>
                <h1 style={{ fontSize: "2.5rem", color: COLORS.balloon, marginBottom: "10px" }}>恭喜通關！</h1>
                <p style={{ fontSize: "1.2rem", color: "#555", marginBottom: "30px" }}>您已完成所有 36 個台東挑戰！</p>

                {/* Reward Section */}
                <div style={{ 
                    background: "#FFF", 
                    padding: "30px", 
                    borderRadius: "20px", 
                    boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
                    textAlign: "center",
                    marginBottom: "30px",
                    maxWidth: "90%",
                    width: "400px",
                    border: "2px solid #FFD700"
                }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", color: "#FF8F00", marginBottom: "15px" }}>
                        <LucideAward size={48} />
                    </div>
                    <h3 style={{ margin: "0 0 10px 0", fontSize: "1.8rem", color: "#333" }}>熱氣球大師徽章</h3>
                    <p style={{ margin: "0 0 20px 0", color: "#666" }}>請截圖此代碼以領取獎勵</p>
                    
                    <div style={{ 
                        display: "flex", 
                        alignItems: "center", 
                        justifyContent: "space-between", 
                        background: "#f5f5f5", 
                        padding: "15px 20px", 
                        borderRadius: "10px",
                        border: "1px dashed #999"
                    }}>
                        <span style={{ fontFamily: "monospace", fontSize: "1.2rem", fontWeight: "bold", letterSpacing: "1px", color: "#333" }}>
                            {serialCode}
                        </span>
                        <button 
                            onClick={copyToClipboard}
                            onTouchStart={(e) => e.stopPropagation()}
                            style={{
                                background: isCopied ? "#4CAF50" : "transparent",
                                border: "none",
                                cursor: "pointer",
                                padding: "8px",
                                borderRadius: "5px",
                                color: isCopied ? "white" : "#666",
                                transition: "all 0.2s"
                            }}
                            title="複製代碼"
                        >
                            {isCopied ? <LucideCheck size={20} /> : <LucideCopy size={20} />}
                        </button>
                    </div>
                </div>

                <button 
                    onClick={resetGame}
                    onTouchStart={(e) => e.stopPropagation()}
                    style={{
                        padding: "15px 30px",
                        fontSize: "1.1rem",
                        background: "#333",
                        color: "white",
                        border: "none",
                        borderRadius: "30px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px"
                    }}
                >
                    <LucideRotateCcw size={18} /> 再次遊玩
                </button>
            </div>
        )}

        {/* Playing HUD */}
        {(gameState === "playing") && (
            <div style={{
                position: "absolute", 
                bottom: 30,
                width: "100%", 
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                pointerEvents: "none",
                opacity: 0.8,
                color: "#444"
            }}>
                <LucideFlame size={32} color={isBurningRef.current ? COLORS.flame : "#ccc"} />
                <span style={{ marginTop: "10px", fontSize: "1.2rem" }}>按住加熱</span>
            </div>
        )}
    </div>
  );
};

// --- Styles ---
const menuBtnStyle = {
    background: "white",
    border: "none",
    borderRadius: "15px",
    padding: "20px",
    cursor: "pointer",
    boxShadow: "0 4px 10px rgba(0,0,0,0.2)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: "80px",
    color: "#333"
};

const root = createRoot(document.getElementById("root")!);
root.render(<BalloonGame />);