import React from "react";
import { createRoot } from "react-dom/client";
import { BookOpen, Edit3, Eye, Loader2, LogOut, PenLine, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import "./styles.css";

type User = {
  id: number;
  username: string;
  email: string;
  created_at: string;
};

type Post = {
  id: number;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  published: boolean;
  created_at: string;
  updated_at: string;
  author: { id: number; username: string };
};

type View =
  | { name: "home" }
  | { name: "post"; slug: string }
  | { name: "author"; username: string }
  | { name: "login" }
  | { name: "register" }
  | { name: "dashboard" };

type PostDraft = {
  title: string;
  summary: string;
  content: string;
  published: boolean;
};

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";
const TOKEN_KEY = "blog_access_token";
const emptyDraft: PostDraft = { title: "", summary: "", content: "", published: false };
const authorDisplayNames: Record<string, string> = {
  demo_author: "夏日代码",
  tech_writer: "后端小岛"
};

function displayAuthor(username: string): string {
  return authorDisplayNames[username] ?? username;
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => ({ detail: "Request failed" }));
    throw new Error(body.detail ?? "请求失败");
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

const api = {
  listPosts: () => request<Post[]>("/posts"),
  getPost: (slug: string) => request<Post>(`/posts/${slug}`),
  listAuthorPosts: (username: string) => request<Post[]>(`/authors/${username}/posts`),
  me: (token: string) => request<User>("/auth/me", {}, token),
  login: (usernameOrEmail: string, password: string) =>
    request<{ access_token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username_or_email: usernameOrEmail, password })
    }),
  register: (username: string, email: string, password: string) =>
    request<User>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, email, password })
    }),
  listMyPosts: (token: string) => request<Post[]>("/me/posts", {}, token),
  createPost: (token: string, draft: PostDraft) =>
    request<Post>("/me/posts", { method: "POST", body: JSON.stringify(draft) }, token),
  updatePost: (token: string, id: number, draft: PostDraft) =>
    request<Post>(`/me/posts/${id}`, { method: "PATCH", body: JSON.stringify(draft) }, token),
  deletePost: (token: string, id: number) => request<void>(`/me/posts/${id}`, { method: "DELETE" }, token)
};

function App() {
  const [view, setView] = React.useState<View>({ name: "home" });
  const [token, setToken] = React.useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = React.useState<User | null>(null);
  const [posts, setPosts] = React.useState<Post[]>([]);
  const [selectedPost, setSelectedPost] = React.useState<Post | null>(null);
  const [myPosts, setMyPosts] = React.useState<Post[]>([]);
  const [draft, setDraft] = React.useState<PostDraft>(emptyDraft);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!token) return;
    api
      .me(token)
      .then(setUser)
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
      });
  }, [token]);

  React.useEffect(() => {
    setError(null);
    setLoading(true);

    if (view.name === "home") {
      api.listPosts().then(setPosts).catch(captureError).finally(stopLoading);
    } else if (view.name === "post") {
      api.getPost(view.slug).then(setSelectedPost).catch(captureError).finally(stopLoading);
    } else if (view.name === "author") {
      api.listAuthorPosts(view.username).then(setPosts).catch(captureError).finally(stopLoading);
    } else if (view.name === "dashboard" && token) {
      api.listMyPosts(token).then(setMyPosts).catch(captureError).finally(stopLoading);
    } else {
      setLoading(false);
    }

    function captureError(err: Error) {
      setError(err.message);
    }

    function stopLoading() {
      setLoading(false);
    }
  }, [view, token]);

  function navigate(nextView: View) {
    if (nextView.name === "dashboard" && !token) {
      setView({ name: "login" });
      return;
    }
    setView(nextView);
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setMyPosts([]);
    setView({ name: "home" });
  }

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError(null);
    try {
      const result = await api.login(String(form.get("identity")), String(form.get("password")));
      localStorage.setItem(TOKEN_KEY, result.access_token);
      setToken(result.access_token);
      setView({ name: "dashboard" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "发生未知错误");
    } finally {
      setSaving(false);
    }
  }

  async function handleRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError(null);
    try {
      await api.register(String(form.get("username")), String(form.get("email")), String(form.get("password")));
      const result = await api.login(String(form.get("username")), String(form.get("password")));
      localStorage.setItem(TOKEN_KEY, result.access_token);
      setToken(result.access_token);
      setView({ name: "dashboard" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "发生未知错误");
    } finally {
      setSaving(false);
    }
  }

  async function savePost(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const saved = editingId ? await api.updatePost(token, editingId, draft) : await api.createPost(token, draft);
      setMyPosts((current) => {
        if (editingId) return current.map((post) => (post.id === saved.id ? saved : post));
        return [saved, ...current];
      });
      setDraft(emptyDraft);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "发生未知错误");
    } finally {
      setSaving(false);
    }
  }

  async function removePost(postId: number) {
    if (!token) return;
    await api.deletePost(token, postId);
    setMyPosts((current) => current.filter((post) => post.id !== postId));
    if (editingId === postId) {
      setEditingId(null);
      setDraft(emptyDraft);
    }
  }

  function editPost(post: Post) {
    setEditingId(post.id);
    setDraft({
      title: post.title,
      summary: post.summary ?? "",
      content: post.content,
      published: post.published
    });
  }

  return (
    <main className="app-shell">
      <nav className="topnav">
        <button className="brand" type="button" onClick={() => navigate({ name: "home" })}>
          <BookOpen size={24} />
          博客工作台
        </button>
        <div className="nav-actions">
          <button type="button" onClick={() => navigate({ name: "home" })}>
            文章
          </button>
          <button type="button" onClick={() => navigate({ name: "dashboard" })}>
            <PenLine size={17} />
            写作后台
          </button>
          {user ? (
            <button type="button" onClick={handleLogout}>
              <LogOut size={17} /> {user.username}
            </button>
          ) : (
            <button type="button" onClick={() => navigate({ name: "login" })}>
              登录
            </button>
          )}
        </div>
      </nav>

      {error && <div className="notice">{error}</div>}

      {view.name === "home" && (
        <PostList
          title="已发布文章"
          subtitle="这里展示所有作者公开发布的文章。"
          loading={loading}
          posts={posts}
          navigate={navigate}
        />
      )}
      {view.name === "author" && (
        <PostList
          title={`${displayAuthor(view.username)} 的文章`}
          subtitle="只查看这位作者公开发布的内容。"
          loading={loading}
          posts={posts}
          navigate={navigate}
        />
      )}
      {view.name === "post" && <PostDetail loading={loading} post={selectedPost} navigate={navigate} />}
      {view.name === "login" && <LoginView saving={saving} onSubmit={handleLogin} navigate={navigate} />}
      {view.name === "register" && <RegisterView saving={saving} onSubmit={handleRegister} navigate={navigate} />}
      {view.name === "dashboard" && (
        <Dashboard
          draft={draft}
          editingId={editingId}
          loading={loading}
          myPosts={myPosts}
          saving={saving}
          setDraft={setDraft}
          savePost={savePost}
          editPost={editPost}
          removePost={removePost}
          navigate={navigate}
        />
      )}
    </main>
  );
}

function PostList({
  title,
  subtitle,
  loading,
  posts,
  navigate
}: {
  title: string;
  subtitle: string;
  loading: boolean;
  posts: Post[];
  navigate: (view: View) => void;
}) {
  return (
    <section>
      <header className="hero">
        <div className="hero-copy">
          <div className="hero-kicker">
            <Sparkles size={17} />
            多作者博客系统
          </div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <div className="hero-stats">
          <span>{posts.length}</span>
          <strong>公开文章</strong>
        </div>
      </header>
      {loading ? (
        <EmptyState text="正在加载文章..." />
      ) : posts.length === 0 ? (
        <EmptyState text="还没有已发布文章。" />
      ) : (
        <div className="post-grid content-band">
          {posts.map((post) => (
            <article className="post-card" key={post.id}>
              <button type="button" className="link-title" onClick={() => navigate({ name: "post", slug: post.slug })}>
                {post.title}
              </button>
              <p>{post.summary || post.content.slice(0, 150)}</p>
              <footer>
                <button type="button" onClick={() => navigate({ name: "author", username: post.author.username })}>
                  {displayAuthor(post.author.username)}
                </button>
                <time>{new Date(post.created_at).toLocaleDateString("zh-CN")}</time>
              </footer>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function PostDetail({
  loading,
  post,
  navigate
}: {
  loading: boolean;
  post: Post | null;
  navigate: (view: View) => void;
}) {
  if (loading) return <EmptyState text="正在加载文章..." />;
  if (!post) return <EmptyState text="没有找到这篇文章。" />;

  return (
    <article className="reader">
      <button className="text-button" type="button" onClick={() => navigate({ name: "home" })}>
        返回文章列表
      </button>
      <h1>{post.title}</h1>
      <div className="meta-row">
        <button type="button" onClick={() => navigate({ name: "author", username: post.author.username })}>
          {displayAuthor(post.author.username)}
        </button>
        <time>{new Date(post.created_at).toLocaleString()}</time>
      </div>
      {post.summary && <p className="summary">{post.summary}</p>}
      <div className="post-body">{post.content}</div>
    </article>
  );
}

function LoginView({
  saving,
  onSubmit,
  navigate
}: {
  saving: boolean;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  navigate: (view: View) => void;
}) {
  return (
    <AuthPanel title="登录" onSubmit={onSubmit} saving={saving} submitText="登录">
      <input name="identity" placeholder="用户名或邮箱" required />
      <input name="password" placeholder="密码" type="password" required />
      <button className="text-button" type="button" onClick={() => navigate({ name: "register" })}>
        创建作者账号
      </button>
    </AuthPanel>
  );
}

function RegisterView({
  saving,
  onSubmit,
  navigate
}: {
  saving: boolean;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  navigate: (view: View) => void;
}) {
  return (
    <AuthPanel title="注册作者账号" onSubmit={onSubmit} saving={saving} submitText="创建账号">
      <input name="username" placeholder="用户名" minLength={3} required />
      <input name="email" placeholder="邮箱" type="email" required />
      <input name="password" placeholder="密码，至少 8 位" type="password" minLength={8} required />
      <button className="text-button" type="button" onClick={() => navigate({ name: "login" })}>
        已有账号，去登录
      </button>
    </AuthPanel>
  );
}

function AuthPanel({
  title,
  children,
  saving,
  submitText,
  onSubmit
}: {
  title: string;
  children: React.ReactNode;
  saving: boolean;
  submitText: string;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="auth-panel">
      <h1>{title}</h1>
      <form onSubmit={onSubmit}>
        {children}
        <button className="primary-button" type="submit" disabled={saving}>
          {saving ? <Loader2 className="spin" size={18} /> : <Save size={18} />}
          {submitText}
        </button>
      </form>
    </section>
  );
}

function Dashboard({
  draft,
  editingId,
  loading,
  myPosts,
  saving,
  setDraft,
  savePost,
  editPost,
  removePost,
  navigate
}: {
  draft: PostDraft;
  editingId: number | null;
  loading: boolean;
  myPosts: Post[];
  saving: boolean;
  setDraft: React.Dispatch<React.SetStateAction<PostDraft>>;
  savePost: (event: React.FormEvent<HTMLFormElement>) => void;
  editPost: (post: Post) => void;
  removePost: (postId: number) => void;
  navigate: (view: View) => void;
}) {
  return (
    <section className="dashboard">
      <form className="editor" onSubmit={savePost}>
        <h1>{editingId ? "编辑文章" : "新建文章"}</h1>
        <input
          placeholder="标题"
          value={draft.title}
          onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
          required
        />
        <input
          placeholder="摘要"
          value={draft.summary}
          onChange={(event) => setDraft((current) => ({ ...current, summary: event.target.value }))}
        />
        <textarea
          placeholder="正文内容"
          value={draft.content}
          onChange={(event) => setDraft((current) => ({ ...current, content: event.target.value }))}
          required
        />
        <label className="switch-row">
          <input
            type="checkbox"
            checked={draft.published}
            onChange={(event) => setDraft((current) => ({ ...current, published: event.target.checked }))}
          />
          发布到首页
        </label>
        <button className="primary-button" type="submit" disabled={saving}>
          {saving ? <Loader2 className="spin" size={18} /> : editingId ? <Save size={18} /> : <Plus size={18} />}
          {editingId ? "保存修改" : "创建文章"}
        </button>
      </form>

      <div className="post-table">
        <h1>我的文章</h1>
        {loading ? (
          <EmptyState text="正在加载你的文章..." />
        ) : myPosts.length === 0 ? (
          <EmptyState text="还没有文章。" />
        ) : (
          myPosts.map((post) => (
            <article className="post-row" key={post.id}>
              <div>
                <h2>{post.title}</h2>
                <span>{post.published ? "已发布" : "草稿"}</span>
              </div>
              <div className="row-actions">
                {post.published && (
                  <button type="button" onClick={() => navigate({ name: "post", slug: post.slug })} title="查看">
                    <Eye size={17} />
                  </button>
                )}
                <button type="button" onClick={() => editPost(post)} title="编辑">
                  <Edit3 size={17} />
                </button>
                <button type="button" onClick={() => removePost(post.id)} title="删除">
                  <Trash2 size={17} />
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function EmptyState({ text }: { text: string }) {
  return <div className="empty">{text}</div>;
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
