import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { Audio, AVPlaybackStatus } from 'expo-av';
import * as DocumentPicker from 'expo-document-picker';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';

interface AudioFile {
  id: string;
  name: string;
  uri: string;
  duration?: number;
}

export default function AudioPlayer() {
  const [audioFiles, setAudioFiles] = useState<AudioFile[]>([]);
  const [currentTrack, setCurrentTrack] = useState<AudioFile | null>(null);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1.0);
  const [isSeeking, setIsSeeking] = useState(false);
  
  const positionRef = useRef(position);
  positionRef.current = position;

  // Configure audio mode on mount
  useEffect(() => {
    setupAudio();
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, []);

  const setupAudio = async () => {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        staysActiveInBackground: true,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });
    } catch (error) {
      console.error('Error setting up audio:', error);
    }
  };

  // Cleanup sound when component unmounts or track changes
  useEffect(() => {
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [sound]);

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

  const onPlaybackStatusUpdate = useCallback((status: AVPlaybackStatus) => {
    if (status.isLoaded) {
      if (!isSeeking) {
        setPosition(status.positionMillis);
      }
      setDuration(status.durationMillis || 0);
      setIsPlaying(status.isPlaying);

      // Auto-play next track when current one finishes
      if (status.didJustFinish) {
        playNextTrack();
      }
    }
  }, [isSeeking, audioFiles, currentTrack]);

  const loadAndPlayTrack = async (track: AudioFile) => {
    try {
      setIsLoading(true);

      // Unload previous sound
      if (sound) {
        await sound.unloadAsync();
      }

      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: track.uri },
        { shouldPlay: true, volume },
        onPlaybackStatusUpdate
      );

      setSound(newSound);
      setCurrentTrack(track);
      setIsPlaying(true);
    } catch (error) {
      console.error('Error loading track:', error);
      Alert.alert('Error', 'Failed to play this audio file. The format may not be supported.');
    } finally {
      setIsLoading(false);
    }
  };

  const togglePlayPause = async () => {
    if (!sound) return;

    try {
      if (isPlaying) {
        await sound.pauseAsync();
      } else {
        await sound.playAsync();
      }
    } catch (error) {
      console.error('Error toggling playback:', error);
    }
  };

  const stopPlayback = async () => {
    if (!sound) return;

    try {
      await sound.stopAsync();
      await sound.setPositionAsync(0);
      setPosition(0);
    } catch (error) {
      console.error('Error stopping playback:', error);
    }
  };

  const seekTo = async (value: number) => {
    if (!sound) return;

    try {
      await sound.setPositionAsync(value);
    } catch (error) {
      console.error('Error seeking:', error);
    }
  };

  const changeVolume = async (value: number) => {
    setVolume(value);
    if (sound) {
      try {
        await sound.setVolumeAsync(value);
      } catch (error) {
        console.error('Error changing volume:', error);
      }
    }
  };

  const playNextTrack = async () => {
    if (!currentTrack || audioFiles.length === 0) return;

    const currentIndex = audioFiles.findIndex((f) => f.id === currentTrack.id);
    const nextIndex = (currentIndex + 1) % audioFiles.length;
    await loadAndPlayTrack(audioFiles[nextIndex]);
  };

  const playPreviousTrack = async () => {
    if (!currentTrack || audioFiles.length === 0) return;

    const currentIndex = audioFiles.findIndex((f) => f.id === currentTrack.id);
    const prevIndex = currentIndex === 0 ? audioFiles.length - 1 : currentIndex - 1;
    await loadAndPlayTrack(audioFiles[prevIndex]);
  };

  const removeTrack = (trackId: string) => {
    if (currentTrack?.id === trackId) {
      stopPlayback();
      setCurrentTrack(null);
      if (sound) {
        sound.unloadAsync();
        setSound(null);
      }
    }
    setAudioFiles((prev) => prev.filter((f) => f.id !== trackId));
  };

  const formatTime = (millis: number) => {
    const totalSeconds = Math.floor(millis / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const renderTrackItem = ({ item }: { item: AudioFile }) => {
    const isCurrentTrack = currentTrack?.id === item.id;

    return (
      <TouchableOpacity
        style={[styles.trackItem, isCurrentTrack && styles.trackItemActive]}
        onPress={() => loadAndPlayTrack(item)}
        activeOpacity={0.7}
      >
        <View style={styles.trackIconContainer}>
          <Ionicons
            name={isCurrentTrack && isPlaying ? 'musical-notes' : 'musical-note'}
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
          contentContainerStyle={styles.trackList}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Player Controls */}
      {currentTrack && (
        <View style={styles.playerContainer}>
          {/* Now Playing Info */}
          <View style={styles.nowPlaying}>
            <View style={styles.albumArt}>
              <Ionicons name="disc" size={40} color="#1DB954" />
            </View>
            <View style={styles.nowPlayingInfo}>
              <Text style={styles.nowPlayingTitle} numberOfLines={1}>
                {currentTrack.name}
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
                  setPosition(value);
                }
              }}
            />
          </View>

          {/* Playback Controls */}
          <View style={styles.controls}>
            <TouchableOpacity
              style={styles.controlButton}
              onPress={playPreviousTrack}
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
              onPress={playNextTrack}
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
              onValueChange={changeVolume}
            />
            <Ionicons name="volume-high" size={20} color="#B3B3B3" />
          </View>

          {/* Stop Button */}
          <TouchableOpacity style={styles.stopButton} onPress={stopPlayback}>
            <Ionicons name="stop" size={20} color="#B3B3B3" />
            <Text style={styles.stopButtonText}>Stop</Text>
          </TouchableOpacity>
        </View>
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
    backgroundColor: '#181818',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 20,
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
