import React, { useState, useEffect } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Trash2, Heart, MessageSquare, ChevronDown, ChevronUp, CheckCircle2 } from 'lucide-react';
import axiosInstance from '../lib/axiosInstance';
import { useUser } from '../lib/AuthContext';

export default function Comments({ videoId, videoOwnerId }) {
  const { user } = useUser();
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);

  // Reply states
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState('');

  // Expand replies state
  const [expandedReplies, setExpandedReplies] = useState({});

  useEffect(() => {
    if (videoId) fetchComments();
  }, [videoId]);

  const fetchComments = async () => {
    try {
      const res = await axiosInstance.get(`/api/comments/${videoId}`);
      setComments(res.data || []);
    } catch (err) {
      console.error('Failed to fetch comments', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || posting) return;
    setPosting(true);
    try {
      const res = await axiosInstance.post(`/api/comments/${videoId}`, {
        body: newComment.trim(),
      });
      setComments(prev => [res.data, ...prev]);
      setNewComment('');
    } catch (err) {
      console.error('Failed to post comment', err);
    } finally {
      setPosting(false);
    }
  };

  const handlePostReply = async (parentId) => {
    if (!replyText.trim() || posting) return;
    setPosting(true);
    try {
      const res = await axiosInstance.post(`/api/comments/${videoId}`, {
        body: replyText.trim(),
        parent_id: parentId,
      });

      setComments(prev => prev.map(c => {
        if (c.id === parentId) {
          return {
            ...c,
            replies: [...(c.replies || []), res.data]
          };
        }
        return c;
      }));

      setReplyText('');
      setReplyingToId(null);
      setExpandedReplies(prev => ({ ...prev, [parentId]: true }));
    } catch (err) {
      console.error('Failed to post reply', err);
    } finally {
      setPosting(false);
    }
  };

  const handleToggleHeart = async (commentId, isReply = false, parentId = null) => {
    try {
      const res = await axiosInstance.post(`/api/comments/heart/${commentId}`);
      const newHeartState = res.data.hearted_by_owner;

      if (!isReply) {
        setComments(prev => prev.map(c => c.id === commentId ? { ...c, hearted_by_owner: newHeartState } : c));
      } else {
        setComments(prev => prev.map(c => {
          if (c.id === parentId) {
            return {
              ...c,
              replies: (c.replies || []).map(r => r.id === commentId ? { ...r, hearted_by_owner: newHeartState } : r)
            };
          }
          return c;
        }));
      }
    } catch (err) {
      console.error('Failed to heart comment', err);
    }
  };

  const handleDelete = async (commentId, isReply = false, parentId = null) => {
    if (!confirm('Delete comment?')) return;
    try {
      await axiosInstance.delete(`/api/comments/${commentId}`);
      if (!isReply) {
        setComments(comments.filter(c => c.id !== commentId));
      } else {
        setComments(prev => prev.map(c => {
          if (c.id === parentId) {
            return { ...c, replies: (c.replies || []).filter(r => r.id !== commentId) };
          }
          return c;
        }));
      }
    } catch (err) {
      console.error('Failed to delete comment', err);
    }
  };

  const toggleRepliesVisibility = (parentId) => {
    setExpandedReplies(prev => ({ ...prev, [parentId]: !prev[parentId] }));
  };

  if (loading) {
    return <div className="py-4 text-gray-500 text-sm">Loading comments...</div>;
  }

  const isVideoOwner = user && videoOwnerId && user.id === videoOwnerId;

  return (
    <div className="mt-6">
      <h3 className="text-lg font-bold mb-6 text-gray-900">{comments.length} Comments</h3>

      {/* Main Comment Input Form */}
      {user && (
        <div className="flex gap-4 mb-8">
          <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 shrink-0">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-blue-600 text-white font-bold">
                {user.name?.charAt(0).toUpperCase() || 'U'}
              </div>
            )}
          </div>
          <form onSubmit={handlePostComment} className="flex-1 flex flex-col items-end">
            <input
              type="text"
              placeholder="Add a comment..."
              className="w-full border-b border-gray-300 pb-1 focus:outline-none focus:border-black transition-colors bg-transparent text-sm"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
            />
            {newComment.trim() && (
              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setNewComment('')}
                  className="px-4 py-2 hover:bg-gray-100 rounded-full font-medium text-xs text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={posting}
                  className="px-4 py-2 bg-blue-600 text-white rounded-full font-medium text-xs hover:bg-blue-700 disabled:opacity-50"
                >
                  {posting ? 'Posting...' : 'Comment'}
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* Comments List */}
      <div className="flex flex-col gap-6">
        {comments.map((comment) => {
          const commenterName = comment.users?.channel_name || comment.users?.name || 'User';
          const commenterAvatar = comment.users?.avatar_url || '';
          const replies = comment.replies || [];
          const showReplies = expandedReplies[comment.id];
          const isCommentByOwner = videoOwnerId && comment.user_id === videoOwnerId;

          return (
            <div key={comment.id} className="flex flex-col gap-3 group">
              <div className="flex gap-4">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 shrink-0">
                  {commenterAvatar ? (
                    <img src={commenterAvatar} alt={commenterName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gray-500 text-white font-bold">
                      {commenterName?.charAt(0).toUpperCase() || 'U'}
                    </div>
                  )}
                </div>

                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* YouTube Creator Badge Highlighting */}
                    {isCommentByOwner ? (
                      <div className="flex items-center gap-1 bg-gray-800 text-white px-2.5 py-0.5 rounded-full text-xs font-semibold shadow-sm">
                        <span>{commenterName}</span>
                        <CheckCircle2 className="w-3 h-3 text-gray-300 fill-current" />
                      </div>
                    ) : (
                      <span className="font-medium text-[13px] text-gray-900">{commenterName}</span>
                    )}

                    <span className="text-xs text-gray-500">
                      {formatDistanceToNow(new Date(comment.created_at || Date.now()), { addSuffix: true })}
                    </span>
                  </div>

                  <p className="text-sm mt-1 whitespace-pre-wrap break-words text-gray-800">{comment.body}</p>

                  {/* Comment Actions: Reply button & Owner Heart badge/button */}
                  <div className="flex items-center gap-4 mt-2">
                    {user && (
                      <button
                        onClick={() => setReplyingToId(replyingToId === comment.id ? null : comment.id)}
                        className="text-xs font-semibold text-gray-600 hover:text-gray-900 flex items-center gap-1.5 py-1 px-2.5 rounded-full hover:bg-gray-100 transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Reply
                      </button>
                    )}

                    {/* Owner Heart Badge / Button */}
                    {isVideoOwner ? (
                      <button
                        onClick={() => handleToggleHeart(comment.id)}
                        className={`text-xs font-semibold flex items-center gap-1.5 py-1 px-2.5 rounded-full transition-colors ${
                          comment.hearted_by_owner ? 'text-red-600 bg-red-50 hover:bg-red-100' : 'text-gray-600 hover:bg-gray-100'
                        }`}
                        title="Heart comment as video owner"
                      >
                        <Heart className={`w-3.5 h-3.5 ${comment.hearted_by_owner ? 'fill-current text-red-600' : ''}`} />
                        {comment.hearted_by_owner ? 'Hearted' : 'Heart'}
                      </button>
                    ) : comment.hearted_by_owner ? (
                      <div className="flex items-center gap-1 bg-red-50 text-red-600 px-2 py-0.5 rounded-full text-[11px] font-medium" title="Hearted by video owner">
                        <Heart className="w-3 h-3 fill-current" />
                        <span>Owner loved</span>
                      </div>
                    ) : null}

                    {user && user.id === comment.user_id && (
                      <button
                        onClick={() => handleDelete(comment.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-100 rounded-full text-gray-500 transition-opacity"
                        title="Delete comment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Inline Reply Form */}
                  {replyingToId === comment.id && (
                    <div className="flex gap-3 mt-3 ml-2">
                      <input
                        type="text"
                        placeholder="Add a reply..."
                        className="flex-1 border-b border-gray-300 pb-1 text-xs focus:outline-none focus:border-black bg-transparent"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        autoFocus
                      />
                      <button
                        onClick={() => handlePostReply(comment.id)}
                        disabled={posting || !replyText.trim()}
                        className="px-3 py-1 bg-blue-600 text-white rounded-full font-medium text-xs hover:bg-blue-700 disabled:opacity-50"
                      >
                        Reply
                      </button>
                      <button
                        onClick={() => { setReplyingToId(null); setReplyText(''); }}
                        className="px-3 py-1 text-gray-600 hover:bg-gray-100 rounded-full font-medium text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  {/* Replies Toggle Button */}
                  {replies.length > 0 && (
                    <button
                      onClick={() => toggleRepliesVisibility(comment.id)}
                      className="flex items-center gap-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 w-fit px-3 py-1.5 rounded-full mt-2 transition-colors"
                    >
                      {showReplies ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      <span>{replies.length} {replies.length === 1 ? 'reply' : 'replies'}</span>
                    </button>
                  )}

                  {/* Nested Replies List */}
                  {showReplies && replies.length > 0 && (
                    <div className="flex flex-col gap-4 mt-3 ml-6 border-l-2 border-gray-100 pl-4">
                      {replies.map((reply) => {
                        const replyName = reply.users?.channel_name || reply.users?.name || 'User';
                        const replyAvatar = reply.users?.avatar_url || '';
                        const isReplyByOwner = videoOwnerId && reply.user_id === videoOwnerId;

                        return (
                          <div key={reply.id} className="flex gap-3 group/reply">
                            <div className="w-8 h-8 rounded-full overflow-hidden bg-gray-200 shrink-0">
                              {replyAvatar ? (
                                <img src={replyAvatar} alt={replyName} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gray-500 text-white text-xs font-bold">
                                  {replyName.charAt(0).toUpperCase()}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-col flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                {isReplyByOwner ? (
                                  <div className="flex items-center gap-1 bg-gray-800 text-white px-2 py-0.5 rounded-full text-[11px] font-semibold shadow-sm">
                                    <span>{replyName}</span>
                                    <CheckCircle2 className="w-2.5 h-2.5 text-gray-300 fill-current" />
                                  </div>
                                ) : (
                                  <span className="font-medium text-xs text-gray-900">{replyName}</span>
                                )}

                                <span className="text-[11px] text-gray-500">
                                  {formatDistanceToNow(new Date(reply.created_at || Date.now()), { addSuffix: true })}
                                </span>
                              </div>

                              <p className="text-xs mt-1 whitespace-pre-wrap break-words text-gray-800">{reply.body}</p>

                              <div className="flex items-center gap-3 mt-1.5">
                                {isVideoOwner && (
                                  <button
                                    onClick={() => handleToggleHeart(reply.id, true, comment.id)}
                                    className={`text-[11px] font-semibold flex items-center gap-1 py-0.5 px-2 rounded-full transition-colors ${
                                      reply.hearted_by_owner ? 'text-red-600 bg-red-50' : 'text-gray-600 hover:bg-gray-100'
                                    }`}
                                  >
                                    <Heart className={`w-3 h-3 ${reply.hearted_by_owner ? 'fill-current text-red-600' : ''}`} />
                                    {reply.hearted_by_owner ? 'Hearted' : 'Heart'}
                                  </button>
                                )}

                                {reply.hearted_by_owner && !isVideoOwner && (
                                  <div className="flex items-center gap-1 bg-red-50 text-red-600 px-2 py-0.5 rounded-full text-[10px] font-medium">
                                    <Heart className="w-3 h-3 fill-current" />
                                    <span>Owner loved</span>
                                  </div>
                                )}

                                {user && user.id === reply.user_id && (
                                  <button
                                    onClick={() => handleDelete(reply.id, true, comment.id)}
                                    className="opacity-0 group-hover/reply:opacity-100 p-1 hover:bg-gray-100 rounded-full text-gray-500 transition-opacity"
                                    title="Delete reply"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
