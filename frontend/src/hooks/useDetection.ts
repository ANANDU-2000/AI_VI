import { useCallback, useState } from 'react';
import type { Detection, SessionMetrics } from '../types';

export function useDetection() {
  const [detections, setDetections] = useState<Detection[]>([]);
  const [metrics, setMetrics] = useState<SessionMetrics | null>(null);
  const [selectedDetection, setSelectedDetection] = useState<Detection | null>(null);
  const [latestRawImage, setLatestRawImage] = useState<string>('');
  const [latestAnnotatedImage, setLatestAnnotatedImage] = useState<string>('');

  const handleWsMessage = useCallback((msg: { type: string; detection?: Detection; metrics?: SessionMetrics }) => {
    if (msg.type === 'detection_event' && msg.detection) {
      setDetections((prev) => [msg.detection!, ...prev]);
      setSelectedDetection(msg.detection);
      if (msg.detection.raw_image_path) {
        setLatestRawImage(msg.detection.raw_image_path);
      }
      if (msg.detection.annotated_image_path) {
        setLatestAnnotatedImage(msg.detection.annotated_image_path);
      }
    }
    if (msg.type === 'metrics_update' && msg.metrics) {
      setMetrics(msg.metrics);
    }
  }, []);

  const addDetection = useCallback((detection: Detection) => {
    setDetections((prev) => [detection, ...prev]);
    setSelectedDetection(detection);
  }, []);

  return {
    detections,
    setDetections,
    metrics,
    setMetrics,
    selectedDetection,
    setSelectedDetection,
    latestRawImage,
    setLatestRawImage,
    latestAnnotatedImage,
    setLatestAnnotatedImage,
    handleWsMessage,
    addDetection,
  };
}
