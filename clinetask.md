# Cline Task Documentation

## Project: Xylic Director - Voice-First AI Filmmaking Application

### Task Progress Tracking

## ✅ Completed Tasks

### 1. Project Analysis & Setup (2026-03-08)
- **Task**: Analyzed project structure and identified core functionality
- **Details**: 
  - Reviewed Next.js application with Gemini Live API integration
  - Identified voice-first filmmaking platform with real-time AI Director
  - Found components for Canvas, VoiceBar, Transcript, Character Bible
  - Documented architecture using WebSocket for real-time communication

### 2. GitHub Repository Setup (2026-03-08)
- **Task**: Setting up version control and GitHub repository
- **Status**: In Progress
- **Details**: 
  - Repository name: `xylicdirector`
  - Found existing local git repository with uncommitted changes
  - Need to commit baseline and push to GitHub

## 🔄 In Progress Tasks

### 3. FFmpeg Frame Extraction Improvement (2026-03-08)
- **Task**: Fix video frame extraction to guarantee first and last frames
- **Issue**: Current implementation uses keyframe-only selection (`select='eq(pict_type,I)'`) which only extracts 1 I-frame
- **Solution**: Implement time-based frame extraction with mandatory first/last frame capture
- **Requirements**: 
  - Must capture first frame (t=0)
  - Must capture last frame (t=duration-0.1)
  - Extract 2 additional middle frames at calculated intervals
  - Use ffprobe to get video duration first

## 📋 Planned Tasks

### 4. Implementation Details
- **Phase 1**: GitHub setup and baseline commit
- **Phase 2**: Create feature branch `feature/ffmpeg-frame-extraction` 
- **Phase 3**: Replace current FFmpeg command in `server.ts` (lines 443-447)
- **Phase 4**: Test implementation with various video types
- **Phase 5**: Document changes and create pull request

---

## Technical Notes

### Current FFmpeg Command (Problematic):
```bash
ffmpeg -i video.mp4 -vf "select='eq(pict_type,I)',scale=512:-1" -vsync vfr -frames:v 4 frame_%02d.jpg
```

### Proposed Solution:
```bash
# 1. Get video duration
ffprobe -v quiet -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 video.mp4

# 2. Extract frames at specific times
ffmpeg -i video.mp4 -vf "scale=512:-1" -frames:v 1 -ss 0 frame_01.jpg
ffmpeg -i video.mp4 -vf "scale=512:-1" -frames:v 1 -ss [duration*0.33] frame_02.jpg  
ffmpeg -i video.mp4 -vf "scale=512:-1" -frames:v 1 -ss [duration*0.66] frame_03.jpg
ffmpeg -i video.mp4 -vf "scale=512:-1" -frames:v 1 -ss [duration-0.1] frame_04.jpg
```

---

*Last Updated: 2026-03-08 23:44*