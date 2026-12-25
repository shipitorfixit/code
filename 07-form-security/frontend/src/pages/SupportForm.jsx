import React, { useState, useRef } from 'react';
import { API_URL } from '../App';

export default function SupportForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState(null);

  const fileInputRef = useRef(null);

  const handleFileSelect = (selectedFile) => {
    if (!selectedFile) return;

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('File size must be less than 10 MB.');
      return;
    }

    setError('');
    setFile(selectedFile);

    if (selectedFile.type.startsWith('image/')) {
      const url = URL.createObjectURL(selectedFile);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }
  };

  const removeFile = (e) => {
    e.stopPropagation();
    setFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('email', email);
      formData.append('message', message);
      if (file) {
        formData.append('attachment', file);
      }

      const response = await fetch(`${API_URL}/api/tickets`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to submit support request.');
      }

      setSubmittedTicket(data);
      setName('');
      setEmail('');
      setMessage('');
      setFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedTicket) {
    return (
      <div className="form-container">
        <div className="card success-card">
          <div className="success-icon">✓</div>
          <h2>Request Received</h2>
          <p className="muted">
            Thanks, <strong>{submittedTicket.name}</strong>. Our support team has received your
            message and will reply to <strong>{submittedTicket.email}</strong> shortly.
          </p>
          <button className="btn btn-primary" onClick={() => setSubmittedTicket(null)}>
            Send another message
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="form-container">
      <div className="form-header">
        <h1>How can we help?</h1>
        <p className="muted">
          Send us a message and attach a screenshot if needed. Our team typically responds within a
          few hours.
        </p>
      </div>

      <form className="card support-form" onSubmit={handleSubmit}>
        {error && <div className="alert-error">{error}</div>}

        <div className="form-row">
          <div className="field">
            <label htmlFor="name">Name</label>
            <input
              id="name"
              type="text"
              placeholder="Jane Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              placeholder="jane@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="message">Message</label>
          <textarea
            id="message"
            rows={5}
            placeholder="Describe what happened or what you need help with..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label>
            Attachment <span className="optional">(optional, max 10 MB)</span>
          </label>
          <div
            className={`dropzone ${isDragging ? 'dragging' : ''} ${file ? 'has-file' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.pdf"
              hidden
              onChange={(e) => handleFileSelect(e.target.files[0])}
            />

            {!file ? (
              <div className="dropzone-placeholder">
                <div className="upload-icon">↑</div>
                <p>
                  <strong>Click to upload</strong> or drag and drop
                </p>
                <span className="muted-sm">PNG, JPG or PDF up to 10 MB</span>
              </div>
            ) : (
              <div className="file-preview-row">
                {previewUrl ? (
                  <img src={previewUrl} alt="Preview" className="file-thumb" />
                ) : (
                  <div className="file-icon-box">FILE</div>
                )}
                <div className="file-meta">
                  <div className="file-name">{file.name}</div>
                  <div className="muted-sm">{(file.size / 1024).toFixed(1)} KB</div>
                </div>
                <button type="button" className="btn-remove" onClick={removeFile}>
                  Remove
                </button>
              </div>
            )}
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
          {submitting ? 'Sending...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
}