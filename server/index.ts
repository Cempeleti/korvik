import app from './app';

const PORT = Number(process.env.PORT || 3001);

app.listen(PORT, () => {
  console.log(`Korvik API server running on http://localhost:${PORT}`);
});
