import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  SafeAreaView,
  StatusBar,
  Alert,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus, AudioModule } from 'expo-audio';
import * as DocumentPicker from 'expo-document-picker';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';

interface AudioFile {
  id: string;
  name: string;
  uri: string;
}

// Separate Player component that gets re-created when track changes
function AudioPlayerControls({ 
  track, 
  volume,
  onVolumeChange,
  onNext,
  onPrevious,
  onStop,
}: {
  track: AudioFile;
  volume: number;
  onVolumeChange: (v: number) => void;
  onNext: () => void;
  onPrevious: () => void;
  onStop: () => void;
}) {
  const player = useAudioPlayer(track.uri);
  const status = useAudioPlayerStatus(player);
  
  const [isSeeking, setIsSeeking] = useState(false);
  const [seekPosition, setSeekPosition] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Auto play when loaded
  useEffect(() => {
    if (player && status?.isLoaded) {
      player.play();
      setIsLoading(false);
    }
  }, [status?.isLoaded]);

  // Update volume
  useEffect(() => {
    if (player) {
      player.volume = volume;
    }
  }, [volume, player]);

  // Handle track completion
  useEffect(() => {
    if (status?.didJustFinish) {
      onNext();
    }
  }, [status?.didJustFinish]);

  const togglePlayPause = () => {
    if (!player) return;
    if (status?.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  const handleStop = () => {
    if (player) {
      player.pause();
      player.seekTo(0);
    }
    onStop();
  };

  const seekTo = (value: number) => {
    if (player) {
      player.seekTo(value);
    }
  };

  const formatTime = (seconds: number) => {
    const totalSeconds = Math.floor(seconds);
    const minutes = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const position = isSeeking ? seekPosition : (status?.currentTime || 0);
  const duration = status?.duration || 0;
  const isPlaying = status?.playing || false;

  return (
    <View style={styles.playerContainer}>
      {/* Now Playing Info */}
      <View style={styles.nowPlaying}>
        <View style={styles.albumArt}>
          <Ionicons name="disc" size={40} color="#1DB954" />
        </View>
        <View style={styles.nowPlayingInfo}>
          <Text style={styles.nowPlayingTitle} numberOfLines={1}>
            {track.name}
          </Text>
          <Text style={styles.nowPlayingArtist}>
            {formatTime(position)} / {formatTime(duration)}
          </Text>
        </View>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <Slider
          style={styles.progressSlider}
          value={position}
          minimumValue={0}
          maximumValue={duration || 1}
          minimumTrackTintColor="#1DB954"
          maximumTrackTintColor="#404040"
          thumbTintColor="#1DB954"
          onSlidingStart={() => setIsSeeking(true)}
          onSlidingComplete={(value) => {
            setIsSeeking(false);
            seekTo(value);
          }}
          onValueChange={(value) => {
            if (isSeeking) {
              setSeekPosition(value);
            }
          }}
        />
      </View>

      {/* Playback Controls */}
      <View style={styles.controls}>
        <TouchableOpacity
          style={styles.controlButton}
          onPress={onPrevious}
        >
          <Ionicons name="play-skip-back" size={32} color="#FFF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.playButton}
          onPress={togglePlayPause}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator size="large" color="#000" />
          ) : (
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={40}
              color="#000"
            />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.controlButton}
          onPress={onNext}
        >
          <Ionicons name="play-skip-forward" size={32} color="#FFF" />
        </TouchableOpacity>
      </View>

      {/* Volume Control */}
      <View style={styles.volumeContainer}>
        <Ionicons name="volume-low" size={20} color="#B3B3B3" />
        <Slider
          style={styles.volumeSlider}
          value={volume}
          minimumValue={0}
          maximumValue={1}
          minimumTrackTintColor="#1DB954"
          maximumTrackTintColor="#404040"
          thumbTintColor="#FFF"
          onValueChange={onVolumeChange}
        />
        <Ionicons name="volume-high" size={20} color="#B3B3B3" />
      </View>

      {/* Stop Button */}
      <TouchableOpacity style={styles.stopButton} onPress={handleStop}>
        <Ionicons name="stop" size={20} color="#B3B3B3" />
        <Text style={styles.stopButtonText}>Stop</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function AudioPlayer() {
  const [audioFiles, setAudioFiles] = useState<AudioFile[]>([]);
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number | null>(null);
  const [volume, setVolume] = useState(1.0);
  const [playerKey, setPlayerKey] = useState(0);

  // Configure audio mode on mount
  useEffect(() => {
    setupAudio();
  }, []);

  const setupAudio = async () => {
    try {
      await AudioModule.setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
      });
    } catch (error) {
      console.error('Error setting up audio:', error);
    }
  };

  const currentTrack = currentTrackIndex !== null ? audioFiles[currentTrackIndex] : null;

  const pickAudioFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets) {
        const newFiles: AudioFile[] = result.assets.map((asset, index) => ({
          id: `${Date.now()}-${index}`,
          name: asset.name || 'Unknown Track',
          uri: asset.uri,
        }));

        setAudioFiles((prev) => [...prev, ...newFiles]);
      }
    } catch (error) {
      console.error('Error picking files:', error);
      Alert.alert('Error', 'Failed to pick audio files');
    }
  };

  const loadAndPlayTrack = (index: number) => {
    setCurrentTrackIndex(index);
    setPlayerKey(prev => prev + 1); // Force re-create player
  };

  const playNextTrack = () => {
    if (audioFiles.length === 0) return;
    const nextIndex = currentTrackIndex !== null 
      ? (currentTrackIndex + 1) % audioFiles.length 
      : 0;
    loadAndPlayTrack(nextIndex);
  };

  const playPreviousTrack = () => {
    if (audioFiles.length === 0) return;
    const prevIndex = currentTrackIndex !== null
      ? (currentTrackIndex === 0 ? audioFiles.length - 1 : currentTrackIndex - 1)
      : audioFiles.length - 1;
    loadAndPlayTrack(prevIndex);
  };

  const stopPlayback = () => {
    // Keep track selected but stop playback
    setPlayerKey(prev => prev + 1);
  };

  const removeTrack = (trackId: string) => {
    const trackIndex = audioFiles.findIndex(f => f.id === trackId);
    
    if (currentTrackIndex !== null) {
      if (trackIndex === currentTrackIndex) {
        // Stop if removing current track
        setCurrentTrackIndex(null);
      } else if (trackIndex < currentTrackIndex) {
        // Adjust index if removing a track before current
        setCurrentTrackIndex(prev => prev !== null ? prev - 1 : null);
      }
    }
    
    setAudioFiles((prev) => prev.filter((f) => f.id !== trackId));
  };

  const renderTrackItem = ({ item, index }: { item: AudioFile; index: number }) => {
    const isCurrentTrack = currentTrackIndex === index;

    return (
      <TouchableOpacity
        style={[styles.trackItem, isCurrentTrack && styles.trackItemActive]}
        onPress={() => loadAndPlayTrack(index)}
        activeOpacity={0.7}
      >
        <View style={styles.trackIconContainer}>
          <Ionicons
            name={isCurrentTrack ? 'musical-notes' : 'musical-note'}
            size={24}
            color={isCurrentTrack ? '#1DB954' : '#B3B3B3'}
          />
        </View>
        <View style={styles.trackInfo}>
          <Text
            style={[styles.trackName, isCurrentTrack && styles.trackNameActive]}
            numberOfLines={1}
          >
            {item.name}
          </Text>
          <Text style={styles.trackFormat}>
            {item.name.split('.').pop()?.toUpperCase() || 'Audio'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.removeButton}
          onPress={() => removeTrack(item.id)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close-circle" size={24} color="#666" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#121212" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Audio Player</Text>
        <TouchableOpacity style={styles.addButton} onPress={pickAudioFiles}>
          <Ionicons name="add-circle" size={32} color="#1DB954" />
        </TouchableOpacity>
      </View>

      {/* Track List */}
      {audioFiles.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="musical-notes-outline" size={80} color="#404040" />
          <Text style={styles.emptyText}>No audio files added</Text>
          <Text style={styles.emptySubtext}>
            Tap the + button to add MP3, M4A, or other audio files
          </Text>
          <TouchableOpacity style={styles.addFilesButton} onPress={pickAudioFiles}>
            <Ionicons name="add" size={24} color="#FFF" />
            <Text style={styles.addFilesButtonText}>Add Audio Files</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={audioFiles}
          renderItem={renderTrackItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.trackList,
            currentTrack && { paddingBottom: 280 }
          ]}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Player Controls */}
      {currentTrack && (
        <AudioPlayerControls
          key={`${currentTrack.id}-${playerKey}`}
          track={currentTrack}
          volume={volume}
          onVolumeChange={setVolume}
          onNext={playNextTrack}
          onPrevious={playPreviousTrack}
          onStop={stopPlayback}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#282828',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFF',
  },
  addButton: {
    padding: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFF',
    marginTop: 20,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#B3B3B3',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  addFilesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1DB954',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 30,
    marginTop: 24,
    gap: 8,
  },
  addFilesButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  trackList: {
    padding: 16,
  },
  trackItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#181818',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  trackItemActive: {
    backgroundColor: '#282828',
    borderWidth: 1,
    borderColor: '#1DB954',
  },
  trackIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#282828',
    justifyContent: 'center',
    alignItems: 'center',
  },
  trackInfo: {
    flex: 1,
    marginLeft: 12,
  },
  trackName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFF',
  },
  trackNameActive: {
    color: '#1DB954',
  },
  trackFormat: {
    fontSize: 12,
    color: '#B3B3B3',
    marginTop: 4,
  },
  removeButton: {
    padding: 8,
  },
  playerContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#181818',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  nowPlaying: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  albumArt: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: '#282828',
    justifyContent: 'center',
    alignItems: 'center',
  },
  nowPlayingInfo: {
    flex: 1,
    marginLeft: 12,
  },
  nowPlayingTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFF',
  },
  nowPlayingArtist: {
    fontSize: 14,
    color: '#B3B3B3',
    marginTop: 4,
  },
  progressContainer: {
    marginBottom: 8,
  },
  progressSlider: {
    width: '100%',
    height: 40,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 32,
    marginBottom: 16,
  },
  controlButton: {
    padding: 8,
  },
  playButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#1DB954',
    justifyContent: 'center',
    alignItems: 'center',
  },
  volumeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  volumeSlider: {
    flex: 1,
    height: 40,
  },
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  stopButtonText: {
    color: '#B3B3B3',
    fontSize: 14,
  },
});
