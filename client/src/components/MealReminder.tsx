import React, { useEffect, useState } from 'react';
import { MEAL_TYPES } from '../types';

const starts = [450, 750, 990, 1170];

export function MealReminder() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const minutes = now.getHours() * 60 + now.getMinutes();
  const current = starts.findIndex((start, i) => minutes >= start && minutes < start + [120, 120, 90, 120][i]);
  const next = starts.findIndex(start => start > minutes);
  const meal = current >= 0 ? current : next >= 0 ? next : 0;
  const time = new Date(now);
  time.setHours(Math.floor(starts[meal] / 60), starts[meal] % 60, 0, 0);
  return <div className="card reminder">
    <div className="stat-label">{current >= 0 ? 'Serving now' : 'Next meal'}</div>
    <strong>{MEAL_TYPES[meal]}</strong>
    {current < 0 && <span> · {next < 0 ? 'Tomorrow at ' : 'Today at '}{time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>}
  </div>;
}
