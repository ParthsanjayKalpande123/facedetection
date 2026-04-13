import { useState, useCallback, useRef, useEffect } from 'react';

/**
 * Hook for communicating with the Facial Expression Detection API
 * Usage:
 * const { detectEmotion, sessionData, summary, isLoading } = useFacialDetectionAPI('http://localhost:5000');
 */

export const useFacialDetectionAPI = (apiUrl = 'http://localhost:5000') => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sessionData, setSessionData] = useState(null);
  const [summary, setSummary] = useState(null);
  const [histoire, setHistoire] = useState([]);

  /**
   * Process a single frame
   * @param {HTMLCanvasElement | string} frameSource - Canvas element or base64 string
   * @returns {Promise<Object>} Detection result
   */
  const detectEmotion = useCallback(async (frameSource) => {
    try {
      setIsLoading(true);
      setError(null);

      let base64Frame;

      // Handle canvas element
      if (frameSource instanceof HTMLCanvasElement) {
        base64Frame = frameSource.toDataURL('image/jpeg').split(',')[1];
      }
      // Handle base64 string
      else if (typeof frameSource === 'string') {
        base64Frame = frameSource.includes('base64,') 
          ? frameSource.split(',')[1] 
          : frameSource;
      } else {
        throw new Error('Invalid frame source');
      }

      const response = await fetch(`${apiUrl}/api/detect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ frame: base64Frame }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [apiUrl]);

  /**
   * Get current session data
   */
  const getSessionData = useCallback(async () => {
    try {
      const response = await fetch(`${apiUrl}/api/session`);
      if (!response.ok) throw new Error('Failed to fetch session data');
      const data = await response.json();
      setSessionData(data);
      return data;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [apiUrl]);

  /**
   * Get final session summary
   */
  const getSessionSummary = useCallback(async () => {
    try {
      const response = await fetch(`${apiUrl}/api/session/summary`);
      if (!response.ok) throw new Error('Failed to fetch summary');
      const data = await response.json();
      setSummary(data);
      return data;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [apiUrl]);

  /**
   * Get emotion history
   */
  const getHistory = useCallback(async (limit = 100) => {
    try {
      const response = await fetch(`${apiUrl}/api/session/history?limit=${limit}`);
      if (!response.ok) throw new Error('Failed to fetch history');
      const data = await response.json();
      setHistoire(data.history);
      return data;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [apiUrl]);

  /**
   * Reset session
   */
  const resetSession = useCallback(async () => {
    try {
      const response = await fetch(`${apiUrl}/api/session/reset`, {
        method: 'POST',
      });
      if (!response.ok) throw new Error('Failed to reset session');
      const data = await response.json();
      setSessionData(null);
      setSummary(null);
      setHistoire([]);
      return data;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [apiUrl]);

  /**
   * Check API health
   */
  const checkHealth = useCallback(async () => {
    try {
      const response = await fetch(`${apiUrl}/api/health`);
      return response.ok;
    } catch {
      return false;
    }
  }, [apiUrl]);

  return {
    detectEmotion,
    getSessionData,
    getSessionSummary,
    getHistory,
    resetSession,
    checkHealth,
    sessionData,
    summary,
    history: histoire,
    isLoading,
    error,
  };
};

export default useFacialDetectionAPI;
