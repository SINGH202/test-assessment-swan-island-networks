import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import Pusher from 'pusher-js';
import useDebouncedValue from './hooks/useDebouncedValue';
import './App.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001';
const PUSHER_KEY = process.env.REACT_APP_PUSHER_KEY;
const PUSHER_CLUSTER = process.env.REACT_APP_PUSHER_CLUSTER;
const PUSHER_CHANNEL = 'chat-channel';

function messageMatchesSearch(msg, term) {
  const lowerTerm = term.toLowerCase();
  return (
    msg.username.toLowerCase().includes(lowerTerm) ||
    (msg.message && msg.message.toLowerCase().includes(lowerTerm))
  );
}

function App() {
  const [messages, setMessages] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [username, setUsername] = useState('');
  const [messageText, setMessageText] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchError, setSearchError] = useState('');
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const searchAbortRef = useRef(null);
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);

  const isSearching = debouncedSearchQuery.trim().length > 0;
  const displayedMessages = isSearching ? searchResults : messages;

  const appendMessage = useCallback((newMessage) => {
    setMessages((prev) => {
      if (prev.some((msg) => msg.id === newMessage.id)) {
        return prev;
      }
      return [...prev, newMessage];
    });
  }, []);

  const removeMessage = useCallback((messageId) => {
    setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
    setSearchResults((prev) => prev.filter((msg) => msg.id !== messageId));
  }, []);

  const handleNewMessageEvent = useCallback((newMessage) => {
    appendMessage(newMessage);

    setSearchResults((prev) => {
      const term = debouncedSearchQuery.trim();
      if (!term || !messageMatchesSearch(newMessage, term)) {
        return prev;
      }
      if (prev.some((msg) => msg.id === newMessage.id)) {
        return prev;
      }
      return [newMessage, ...prev];
    });
  }, [appendMessage, debouncedSearchQuery]);

  useEffect(() => {
    fetchMessages();
  }, []);

  useEffect(() => {
    if (!PUSHER_KEY || !PUSHER_CLUSTER) {
      return undefined;
    }

    const pusher = new Pusher(PUSHER_KEY, {
      cluster: PUSHER_CLUSTER,
    });

    const channel = pusher.subscribe(PUSHER_CHANNEL);

    channel.bind('new-message', handleNewMessageEvent);
    channel.bind('message-deleted', (data) => {
      removeMessage(data.id);
    });

    return () => {
      channel.unbind_all();
      channel.unsubscribe();
      pusher.disconnect();
    };
  }, [handleNewMessageEvent, removeMessage]);

  useEffect(() => {
    if (!isSearching) {
      setSearchResults([]);
      setSearchError('');
      setSearchLoading(false);
      if (searchAbortRef.current) {
        searchAbortRef.current.abort();
        searchAbortRef.current = null;
      }
      return undefined;
    }

    const controller = new AbortController();
    searchAbortRef.current = controller;

    const fetchSearchResults = async () => {
      try {
        setSearchLoading(true);
        setSearchError('');

        const response = await axios.get(`${API_BASE_URL}/api/messages/search`, {
          params: { q: debouncedSearchQuery.trim() },
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setSearchResults(response.data.messages || []);
        }
      } catch (err) {
        if (axios.isCancel(err) || err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
          return;
        }
        if (!controller.signal.aborted) {
          setSearchError('Failed to search messages');
          setSearchResults([]);
          console.error('Error searching messages:', err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
        }
      }
    };

    fetchSearchResults();

    return () => {
      controller.abort();
    };
  }, [debouncedSearchQuery, isSearching]);

  useEffect(() => {
    if (!isSearching) {
      scrollToBottom();
    }
  }, [messages, isSearching]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchMessages = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await axios.get(`${API_BASE_URL}/api/messages`);
      setMessages(response.data.messages || []);
    } catch (err) {
      setError('Failed to load messages');
      console.error('Error fetching messages:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please select an image file');
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        setError('Image size must be less than 5MB');
        return;
      }

      setSelectedImage(file);
      setError('');

      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!username.trim()) {
      setError('Please enter your username');
      return;
    }

    if (!messageText.trim() && !selectedImage) {
      setError('Please enter a message or select an image');
      return;
    }

    try {
      setLoading(true);
      setError('');

      let createdMessage = null;

      if (selectedImage) {
        const formData = new FormData();
        formData.append('username', username.trim());
        formData.append('message', messageText.trim());
        formData.append('image', selectedImage);

        const response = await axios.post(`${API_BASE_URL}/api/messages/with-image`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        createdMessage = response.data?.message;
        removeImage();
      } else {
        const response = await axios.post(`${API_BASE_URL}/api/messages`, {
          username: username.trim(),
          message: messageText.trim(),
        });
        createdMessage = response.data?.message;
      }

      setMessageText('');

      if (createdMessage) {
        appendMessage(createdMessage);

        if (isSearching && messageMatchesSearch(createdMessage, debouncedSearchQuery.trim())) {
          setSearchResults((prev) => {
            if (prev.some((msg) => msg.id === createdMessage.id)) {
              return prev;
            }
            return [createdMessage, ...prev];
          });
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send message');
      console.error('Error sending message:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm('Are you sure you want to delete this message?')) {
      return;
    }

    try {
      await axios.delete(`${API_BASE_URL}/api/messages/${messageId}`);
      removeMessage(messageId);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete message');
      console.error('Error deleting message:', err);
    }
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const renderMessageList = () => {
    if (isSearching) {
      if (searchLoading) {
        return <div className="loading">Searching messages...</div>;
      }

      if (searchError) {
        return <div className="search-error">{searchError}</div>;
      }

      if (displayedMessages.length === 0) {
        return <div className="no-messages">No messages match your search.</div>;
      }
    } else if (loading && messages.length === 0) {
      return <div className="loading">Loading messages...</div>;
    } else if (displayedMessages.length === 0) {
      return (
        <div className="no-messages">
          No messages yet. Start the conversation!
        </div>
      );
    }

    return displayedMessages.map((msg) => (
      <div key={msg.id} className="message-item">
        <div className="message-header">
          <span className="message-username">{msg.username}</span>
          <span className="message-time">{formatTime(msg.created_at)}</span>
        </div>
        {msg.image_url && (
          <div className="message-image">
            <img
              src={`${API_BASE_URL}${msg.image_url}`}
              alt="Shared"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          </div>
        )}
        {msg.message && (
          <div className="message-text">{msg.message}</div>
        )}
        <button
          className="delete-message-btn"
          onClick={() => handleDeleteMessage(msg.id)}
          title="Delete message"
        >
          ×
        </button>
      </div>
    ));
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>💬 Chat App</h1>
        <p>Send messages and share images</p>
      </header>

      <main className="chat-container">
        <div className="search-bar">
          <input
            type="text"
            placeholder="Search messages by username or text..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search messages"
          />
          {isSearching && !searchLoading && !searchError && (
            <span className="search-status">
              {displayedMessages.length} result{displayedMessages.length === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <div className="chat-messages" id="messages-container">
          {renderMessageList()}
          {!isSearching && <div ref={messagesEndRef} />}
        </div>

        <form className="chat-input-form" onSubmit={handleSendMessage}>
          {error && (
            <div className="error-message">{error}</div>
          )}

          <div className="input-group">
            <input
              type="text"
              placeholder="Your username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="username-input"
              disabled={loading}
            />
          </div>

          {imagePreview && (
            <div className="image-preview">
              <img src={imagePreview} alt="Preview" />
              <button type="button" onClick={removeImage} className="remove-image-btn">
                Remove
              </button>
            </div>
          )}

          <div className="input-group">
            <input
              type="text"
              placeholder="Type your message..."
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="message-input"
              disabled={loading}
            />
            <label className="image-upload-label">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                disabled={loading}
                style={{ display: 'none' }}
              />
              📷
            </label>
          </div>

          <button
            type="submit"
            className="send-button"
            disabled={loading || (!messageText.trim() && !selectedImage)}
          >
            {loading ? 'Sending...' : 'Send'}
          </button>
        </form>
      </main>
    </div>
  );
}

export default App;
