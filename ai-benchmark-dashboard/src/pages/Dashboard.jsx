import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity, Clock, Hash, Timer, Sparkles, Cpu, Network, Database, Send,
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, AreaChart, Area,
} from 'recharts';
import styles from './Dashboard.module.css';

const Dashboard = () => {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);

  const handleSend = async () => {
    if (!query) return;
    setLoading(true);

    // Parse patient_id and drug from query (fallback to default if simple)
    let patient_id = "8222157";
    let drug = "insulin";
    const parts = query.split(" ");
    if (parts.length >= 2) {
      patient_id = parts[0];
      drug = parts[1];
    }

    try {
      const response = await fetch("http://localhost:8001/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patient_id, drug })
      });
      const data = await response.json();
      setResults(data);
    } catch (error) {
      console.error("Failed to fetch API:", error);
    } finally {
      setLoading(false);
    }
  };

  const tokenTrend = [
    { name: 'Q1', llm: 180, rag: 145, graph: 110 },
    { name: 'Q2', llm: 195, rag: 152, graph: 118 },
    { name: 'Q3', llm: 210, rag: 160, graph: 120 },
    { name: 'Q4', llm: 188, rag: 150, graph: 112 },
    { name: 'Q5', llm: results?.llm?.metrics?.totalTokens || 200, rag: results?.basicRag?.metrics?.totalTokens || 158, graph: results?.graphRag?.metrics?.totalTokens || 116 },
  ];

  const latencyData = [
    { name: 'LLM', value: results?.llm?.metrics?.responseTime || 2.3 },
    { name: 'Basic RAG', value: results?.basicRag?.metrics?.responseTime || 1.8 },
    { name: 'GraphRAG', value: results?.graphRag?.metrics?.responseTime || 1.2 },
  ];

  const costData = [
    { name: 'LLM', value: (results?.llm?.metrics?.totalTokens || 200) * 0.0001 },
    { name: 'Basic RAG', value: (results?.basicRag?.metrics?.totalTokens || 158) * 0.0001 },
    { name: 'GraphRAG', value: (results?.graphRag?.metrics?.totalTokens || 116) * 0.0001 },
  ];

  const renderCard = (title, badge, type, resultData, className) => (
    <motion.div className={`${styles.card} ${styles[className]}`} whileHover={{ y: -6 }} transition={{ duration: 0.3 }}>
      <div className={styles.cardTop}>
        <div className={styles.cardHeader}>
          <div className={styles.cardTitle}>{title}</div>
          <div className={styles.cardBadge}>{badge}</div>
        </div>
        <div className={styles.responseBox}>
          <div className={styles.responseHeader}>
            <Activity size={14} />
            <span>AI Response</span>
          </div>
          <div className={styles.responseBody} style={{ overflowY: 'auto', maxHeight: '250px' }}>
            {loading ? (
              <span className={styles.typing}>Processing via {title}...</span>
            ) : resultData ? (
              <div style={{ fontSize: '12px', whiteSpace: 'pre-wrap' }}>{resultData.response}</div>
            ) : (
              <span className={styles.typing}>Waiting for query... (e.g., "8222157 insulin")</span>
            )}
          </div>
        </div>
        <div className={styles.queryRow}>
          <input className={styles.queryInput} placeholder='Format: "PatientID Drug"' value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} />
          <button className={styles.sendButton} type="button" onClick={handleSend} disabled={loading}>
            <Send size={14} /> Send
          </button>
        </div>
      </div>
      <div className={styles.divider} />
      <div className={styles.cardBottom}>
        <div className={styles.metricsTitle}>TOKENS AND RESPONSE TIME</div>
        <div className={styles.metricsGrid}>
          <div className={styles.metricBox}>
            <span><Hash size={12} /> Prompt Tokens</span>
            <strong>{resultData?.metrics?.promptTokens || '--'}</strong>
            <div className={styles.metricBar} />
          </div>
          <div className={styles.metricBox}>
            <span><Cpu size={12} /> Completion</span>
            <strong>{resultData?.metrics?.completionTokens || '--'}</strong>
            <div className={styles.metricBar} />
          </div>
          <div className={styles.metricBox}>
            <span><Database size={12} /> Total</span>
            <strong>{resultData?.metrics?.totalTokens || '--'}</strong>
            <div className={styles.metricBar} />
          </div>
          <div className={styles.metricBox}>
            <span><Timer size={12} /> Response Time</span>
            <strong>{resultData?.metrics?.responseTime ? `${resultData.metrics.responseTime}s` : '--'}</strong>
            <div className={styles.metricBar} />
          </div>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className={styles.dashboard}>
      <div className={styles.grid}>
        {renderCard('LLM', 'Baseline', 'llm', results?.llm, 'llm')}
        {renderCard('BASIC RAG', 'Standard', 'basicRag', results?.basicRag, 'rag')}
        {renderCard('GRAPH RAG', 'Optimized', 'graphRag', results?.graphRag, 'graph')}
      </div>

      <div className={styles.analyticsSection}>
        <div className={styles.analyticsHeader}>
          <div>
            <h2>Benchmark Analytics</h2>
            <p>Token efficiency, latency, and cost trends across pipelines.</p>
          </div>
          <div className={styles.analyticsPill}>
            <Network size={14} /> Live Benchmarks
          </div>
        </div>

        <div className={styles.analyticsGrid}>
          <motion.div className={styles.analyticsCard} whileHover={{ y: -4 }}>
            <div className={styles.analyticsTitle}>Token Usage Trend</div>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={tokenTrend}>
                <CartesianGrid stroke="rgba(15, 23, 42, 0.08)" />
                <XAxis dataKey="name" stroke="rgba(15, 23, 42, 0.6)" />
                <YAxis stroke="rgba(15, 23, 42, 0.6)" />
                <Tooltip contentStyle={{ background: 'rgba(255, 255, 255, 0.95)', border: '1px solid rgba(15, 23, 42, 0.08)', borderRadius: '8px' }} />
                <Line type="monotone" dataKey="llm" stroke="#94a3b8" strokeWidth={2} />
                <Line type="monotone" dataKey="rag" stroke="#60a5fa" strokeWidth={2} />
                <Line type="monotone" dataKey="graph" stroke="#22c55e" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </motion.div>

          <motion.div className={styles.analyticsCard} whileHover={{ y: -4 }}>
            <div className={styles.analyticsTitle}>Latency Comparison (Seconds)</div>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={latencyData}>
                <CartesianGrid stroke="rgba(15, 23, 42, 0.08)" />
                <XAxis dataKey="name" stroke="rgba(15, 23, 42, 0.6)" />
                <YAxis stroke="rgba(15, 23, 42, 0.6)" />
                <Tooltip contentStyle={{ background: 'rgba(255, 255, 255, 0.95)', border: '1px solid rgba(15, 23, 42, 0.08)', borderRadius: '8px' }} />
                <Bar dataKey="value" fill="#60a5fa" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </motion.div>

          <motion.div className={styles.analyticsCard} whileHover={{ y: -4 }}>
            <div className={styles.analyticsTitle}>Cost Estimation ($)</div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={costData}>
                <CartesianGrid stroke="rgba(15, 23, 42, 0.08)" />
                <XAxis dataKey="name" stroke="rgba(15, 23, 42, 0.6)" />
                <YAxis stroke="rgba(15, 23, 42, 0.6)" />
                <Tooltip contentStyle={{ background: 'rgba(255, 255, 255, 0.95)', border: '1px solid rgba(15, 23, 42, 0.08)', borderRadius: '8px' }} />
                <Area type="monotone" dataKey="value" stroke="#22c55e" fill="rgba(34, 197, 94, 0.2)" />
              </AreaChart>
            </ResponsiveContainer>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;