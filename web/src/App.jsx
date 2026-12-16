import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { Home } from './pages/Home'
import { Explore } from './pages/Explore'
import { ProjectView } from './pages/ProjectView'
import { UserPage } from './pages/UserPage'
import { Forums } from './pages/Forums'

function App() {
  return (
    <BrowserRouter basename="/">
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/projects/:id" element={<ProjectView />} />
        <Route path="/users/:username" element={<UserPage />} />
        <Route path="/forums" element={<Forums />} />
        <Route path="/forums/:topicId" element={<Forums />} />
        <Route path="/activity" element={<Home />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
