import React, { useState, useRef, useEffect } from 'react';
import './DatabaseSelector.css';

function DatabaseSelector({ databases, selected, onSelect }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedDb = databases.find(db => db.key === selected);

  const getStatusIcon = (status) => {
    switch (status) {
      case 'connected':
        return '🟢';
      case 'disconnected':
        return '🔴';
      default:
        return '🟡';
    }
  };

  const handleSelect = (dbKey) => {
    onSelect(dbKey);
    setIsOpen(false);
  };

  return (
    <div className="database-selector" ref={dropdownRef}>
      <button
        className="selector-button"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="selector-label">
          {selectedDb ? (
            <>
              {getStatusIcon(selectedDb.status)} {selectedDb.name}
              <span className="selector-port">:{selectedDb.port}</span>
            </>
          ) : (
            <>📂 Select Database</>
          )}
        </span>
        <span className="selector-arrow">{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div className="selector-dropdown">
          <div className="dropdown-header">
            <span>Available Databases</span>
            <span className="dropdown-count">{databases.length}</span>
          </div>
          <div className="dropdown-list">
            {databases.map(db => (
              <button
                key={db.key}
                className={`dropdown-item ${selected === db.key ? 'selected' : ''}`}
                onClick={() => handleSelect(db.key)}
              >
                <div className="item-main">
                  <span className="item-icon">{getStatusIcon(db.status)}</span>
                  <span className="item-name">{db.name}</span>
                </div>
                <div className="item-meta">
                  <span className="item-port">Port {db.port}</span>
                  <span className={`item-status status-${db.status}`}>
                    {db.status === 'connected' ? 'Connected' : db.status === 'disconnected' ? 'Offline' : 'Unknown'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default DatabaseSelector;
