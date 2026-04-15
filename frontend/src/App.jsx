import React, { useState, useEffect } from 'react';

function App() {
  // Состояния для данных
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Состояния для фильтров
  const [severityFilter, setSeverityFilter] = useState('');
  const [sensorIdFilter, setSensorIdFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  
  // Состояния для формы симуляции
  const [showForm, setShowForm] = useState(false);

  // Функция загрузки событий с фильтрами
  const fetchEvents = async () => {
    try {
      const params = new URLSearchParams();
      if (severityFilter) params.append('severity', severityFilter);
      if (sensorIdFilter) params.append('sensor_id', sensorIdFilter);
      if (dateFrom) params.append('date_from', dateFrom);
      if (dateTo) params.append('date_to', dateTo);
      params.append('limit', '100');
      params.append('offset', '0');
      
      const response = await fetch(`/api/events?${params}`);
      const data = await response.json();
      setEvents(data);
      setLoading(false);
    } catch (error) {
      console.error('Ошибка загрузки:', error);
      setLoading(false);
    }
  };

  // Автообновление каждые 3 секунды
  useEffect(() => {
    fetchEvents(); // первая загрузка
    
    const interval = setInterval(() => {
      fetchEvents();
    }, 3000);
    
    return () => clearInterval(interval); // очистка при размонтировании
  }, [severityFilter, sensorIdFilter, dateFrom, dateTo]); // обновлять при изменении фильтров

  // Отправка тестового события
  const simulateSensor = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.target);
    
    const payload = {
      sensor_id: formData.get('sensor_id'),
      location: formData.get('location'),
      temperature: parseFloat(formData.get('temperature')),
      humidity: parseFloat(formData.get('humidity')),
      timestamp: new Date().toISOString()
    };
    
    try {
      const response = await fetch('/webhooks/sensor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      console.log('Отправлено:', result);
      alert('Событие отправлено!');
      event.target.reset(); // очистить форму
      setShowForm(false); // скрыть форму
      fetchEvents(); // обновить таблицу
    } catch (error) {
      console.error('Ошибка:', error);
      alert('Ошибка при отправке');
    }
  };

  // Подсчёт статистики
  const totalEvents = events.length;
  const criticalToday = events.filter(e => {
    if (e.severity !== 'critical') return false;
    const eventDate = new Date(e.created_at).toDateString();
    const today = new Date().toDateString();
    return eventDate === today;
  }).length;
  const lastEvent = events[0]?.sensor_id || '—';
  
  // Цвет строки по severity
  const getRowColor = (severity) => {
    switch(severity) {
      case 'critical': return '#ffcccc'; // красный
      case 'warning': return '#ffffcc';  // жёлтый
      default: return '#ccffcc';          // зелёный
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      <h1 style={{ color: '#333', borderBottom: '2px solid #ccc', paddingBottom: '10px' }}>
        IoT Monitor
      </h1>
      
      {/* Карточки со статистикой */}
      <div style={{ 
        display: 'flex', 
        gap: '20px', 
        marginBottom: '20px',
        flexWrap: 'wrap'
      }}>
        <div style={{ 
          border: '1px solid #ddd', 
          padding: '15px', 
          borderRadius: '8px',
          backgroundColor: '#f9f9f9',
          minWidth: '150px'
        }}>
          <h3 style={{ margin: '0 0 10px 0', color: '#555' }}>Всего событий</h3>
          <p style={{ fontSize: '24px', margin: '0', fontWeight: 'bold' }}>{totalEvents}</p>
        </div>
        <div style={{ 
          border: '1px solid #ddd', 
          padding: '15px', 
          borderRadius: '8px',
          backgroundColor: '#ffcccc',
          minWidth: '150px'
        }}>
          <h3 style={{ margin: '0 0 10px 0', color: '#555' }}>Critical сегодня</h3>
          <p style={{ fontSize: '24px', margin: '0', fontWeight: 'bold' }}>{criticalToday}</p>
        </div>
        <div style={{ 
          border: '1px solid #ddd', 
          padding: '15px', 
          borderRadius: '8px',
          backgroundColor: '#f9f9f9',
          minWidth: '150px'
        }}>
          <h3 style={{ margin: '0 0 10px 0', color: '#555' }}>Последнее событие</h3>
          <p style={{ fontSize: '18px', margin: '0', fontWeight: 'bold' }}>{lastEvent}</p>
        </div>
      </div>
      
      {/* Кнопка симуляции */}
      <button
        onClick={() => setShowForm(!showForm)}
        style={{
          backgroundColor: '#007bff',
          color: 'white',
          border: 'none',
          padding: '10px 20px',
          borderRadius: '5px',
          cursor: 'pointer',
          marginBottom: '20px',
          fontSize: '14px'
        }}
      >
        {showForm ? '✖ Закрыть форму' : '➕ Симулировать датчик'}
      </button>
      
      {/* Форма симуляции */}
      {showForm && (
        <form onSubmit={simulateSensor} style={{
          border: '1px solid #ddd',
          padding: '20px',
          borderRadius: '8px',
          marginBottom: '20px',
          backgroundColor: '#f5f5f5'
        }}>
          <h3 style={{ margin: '0 0 15px 0' }}>Отправить тестовое событие</h3>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input 
              name="sensor_id" 
              placeholder="sensor_id (например: sensor-01)" 
              required
              style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
            />
            <input 
              name="location" 
              placeholder="location (например: Склад А)" 
              required
              style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
            />
            <input 
              name="temperature" 
              type="number" 
              step="0.1" 
              placeholder="temperature" 
              required
              style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', width: '120px' }}
            />
            <input 
              name="humidity" 
              type="number" 
              step="0.1" 
              placeholder="humidity" 
              required
              style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', width: '120px' }}
            />
            <button 
              type="submit"
              style={{
                backgroundColor: '#28a745',
                color: 'white',
                border: 'none',
                padding: '8px 20px',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Отправить
            </button>
          </div>
        </form>
      )}
      
      {/* Фильтры */}
      <div style={{
        border: '1px solid #ddd',
        padding: '15px',
        borderRadius: '8px',
        marginBottom: '20px',
        backgroundColor: '#f9f9f9'
      }}>
        <h3 style={{ margin: '0 0 15px 0' }}>Фильтры</h3>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select 
            value={severityFilter} 
            onChange={(e) => setSeverityFilter(e.target.value)}
            style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
          >
            <option value="">Все severity</option>
            <option value="normal">Normal</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
          
          <input 
            placeholder="sensor_id" 
            value={sensorIdFilter} 
            onChange={(e) => setSensorIdFilter(e.target.value)}
            style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', width: '200px' }}
          />
          
          <input 
            type="date" 
            value={dateFrom} 
            onChange={(e) => setDateFrom(e.target.value)}
            style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
            placeholder="Дата от"
          />
          <span>—</span>
          <input 
            type="date" 
            value={dateTo} 
            onChange={(e) => setDateTo(e.target.value)}
            style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
            placeholder="Дата до"
          />
          
          <button 
            onClick={() => {
              setSeverityFilter('');
              setSensorIdFilter('');
              setDateFrom('');
              setDateTo('');
            }}
            style={{
              backgroundColor: '#6c757d',
              color: 'white',
              border: 'none',
              padding: '8px 20px',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Сбросить
          </button>
        </div>
      </div>
      
      {/* Таблица событий */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{
          width: '100%',
          borderCollapse: 'collapse',
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}>
          <thead>
            <tr style={{ backgroundColor: '#f0f0f0', borderBottom: '2px solid #ddd' }}>
              <th style={{ padding: '12px', textAlign: 'left' }}>Время</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>sensor_id</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>location</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>temp (°C)</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>humidity (%)</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>severity</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>уведомление</th>
            </tr>
          </thead>
          <tbody>
            {loading && events.length === 0 && (
              <tr>
                <td colSpan="7" style={{ padding: '40px', textAlign: 'center' }}>
                  Загрузка данных...
                </td>
              </tr>
            )}
            {!loading && events.length === 0 && (
              <tr>
                <td colSpan="7" style={{ padding: '40px', textAlign: 'center' }}>
                  Нет данных. Нажми "Симулировать датчик" чтобы добавить событие.
                </td>
              </tr>
            )}
            {events.map((event) => (
              <tr 
                key={event.id} 
                style={{ 
                  backgroundColor: getRowColor(event.severity),
                  borderBottom: '1px solid #eee'
                }}
              >
                <td style={{ padding: '10px' }}>{new Date(event.created_at).toLocaleString()}</td>
                <td style={{ padding: '10px' }}>{event.sensor_id}</td>
                <td style={{ padding: '10px' }}>{event.location}</td>
                <td style={{ padding: '10px' }}>{event.temperature}°C</td>
                <td style={{ padding: '10px' }}>{event.humidity}%</td>
                <td style={{ padding: '10px', fontWeight: 'bold' }}>
                  {event.severity === 'critical' && '🔴 '}
                  {event.severity === 'warning' && '🟡 '}
                  {event.severity === 'normal' && '🟢 '}
                  {event.severity}
                </td>
                <td style={{ padding: '10px' }}>
                  {event.notification_sent ? '✅ Отправлено' : '❌ Не отправлено'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {/* Информация об обновлении */}
      <div style={{ 
        marginTop: '20px', 
        fontSize: '12px', 
        color: '#666',
        textAlign: 'center'
      }}>
        Данные обновляются автоматически каждые 3 секунды
      </div>
    </div>
  );
}

export default App;
