import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getForums } from '../lib/api'
import { MessageCircle, Clock, User, Flame } from 'lucide-react'

export function Forums() {
  const [topics, setTopics] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getForums()
      .then((res) => setTopics(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen pt-16 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-scratch-orange"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen pt-16 pb-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Discussion Forums</h1>
            <p className="text-gray-600">
              Join the conversation with the Scratch community
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
          <div className="border-b border-gray-100 px-6 py-4">
            <h2 className="font-semibold text-gray-900 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-scratch-orange" />
              Topics
            </h2>
          </div>
          <div className="divide-y divide-gray-100">
            {topics.length > 0 ? (
              topics.map((topic) => (
                <div key={topic.id} className="px-6 py-4 hover:bg-gray-50 transition-colors group">
                  <Link
                    to={`/forums/${topic.id}`}
                    className="block"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900 group-hover:text-scratch-orange transition-colors">
                          {topic.title}
                        </h3>
                        <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">
                          <span>
                            by{' '}
                            <span className="font-medium text-gray-700">
                              {topic.author?.username || 'unknown'}
                            </span>
                          </span>
                          <span>•</span>
                          <span>
                            {topic.postcount || 0} posts
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold text-gray-900">
                          {topic.postcount || 0}
                        </div>
                        <div className="text-xs text-gray-500">posts</div>
                      </div>
                    </div>
                  </Link>
                </div>
              ))
            ) : (
              <div className="px-6 py-12 text-center text-gray-500">
                No forum topics found.
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 bg-gray-50 rounded-xl border border-gray-200 p-6">
          <h3 className="font-semibold text-gray-900 mb-3">About Scratch Forums</h3>
          <p className="text-sm text-gray-600 leading-relaxed">
            The Scratch Forums are where Scratchers discuss projects, share ideas, and get help.
            Browse topics above or visit the official forums to join the conversation.
          </p>
          <a
            href="https://scratch.mit.edu/discuss/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-sm text-scratch-orange font-medium hover:underline"
          >
            Visit official Scratch forums →
          </a>
        </div>
      </div>
    </div>
  )
}
