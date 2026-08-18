import { useEffect, useMemo, useState } from "react";
import api from "./axiosInstance";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

import "./Dashboard.css";
import Navbar from "./Navbar";

const ITEMS_PER_PAGE = 6;

const COLORS = [
  "#4f46e5",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
];

function Dashboard() {
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [receipts, setReceipts] = useState([]);

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");

  const [receipt, setReceipt] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState("");

  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiProcessing, setAiProcessing] = useState(false);

  const [error, setError] = useState("");
  const [aiMessage, setAiMessage] = useState("");

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // ============================================================
  // HELPERS
  // ============================================================

  const getCategoryId = (expense) => {
    if (!expense) return null;

    return typeof expense.category === "object"
      ? expense.category?.id
      : expense.category;
  };

  const getCategoryName = (expense) => {
    if (!expense) return "Uncategorized";

    if (typeof expense.category === "object") {
      return expense.category?.name || "Uncategorized";
    }

    return (
      categories.find(
        (item) => Number(item.id) === Number(expense.category)
      )?.name || "Uncategorized"
    );
  };

  const getListData = (response) => {
    return response.data?.results || response.data || [];
  };

  // ============================================================
  // LOAD DATA
  // ============================================================

  const loadData = async () => {
    try {
      setError("");

      const [
        expensesResponse,
        categoriesResponse,
        receiptsResponse,
      ] = await Promise.all([
        api.get("/expenses/"),
        api.get("/categories/"),
        api.get("/receipts/"),
      ]);

      setExpenses(getListData(expensesResponse));
      setCategories(getListData(categoriesResponse));
      setReceipts(getListData(receiptsResponse));
    } catch (err) {
      console.error(
        "Dashboard load error:",
        err.response?.data || err.message
      );

      setError(
        "Unable to load your expenses. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // ============================================================
  // RECEIPT
  // ============================================================

  const handleReceiptChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Image must be smaller than 5MB.");
      return;
    }

    if (receiptPreview) {
      URL.revokeObjectURL(receiptPreview);
    }

    const previewUrl = URL.createObjectURL(file);

    setReceipt(file);
    setReceiptPreview(previewUrl);

    // AI will provide these values.
    setTitle("");
    setAmount("");
    setDate("");
    setDescription("");
    setCategory("");

    setAiMessage("");
    setError("");
  };

  const removeReceipt = () => {
    if (receiptPreview) {
      URL.revokeObjectURL(receiptPreview);
    }

    setReceipt(null);
    setReceiptPreview("");
    setAiMessage("");
  };

  // ============================================================
  // RECEIPT UPLOAD + AI
  // ============================================================

  const uploadAndProcessReceipt = async () => {
    if (!receipt) {
      return null;
    }

    setAiProcessing(true);
    setSaving(true);
    setAiMessage("Uploading receipt...");
    setError("");

    try {
      // --------------------------------------------------------
      // STEP 1: Upload image
      // --------------------------------------------------------

      const formData = new FormData();

      formData.append("image", receipt);

      const uploadResponse = await api.post(
        "/receipts/",
        formData
      );

      const receiptId = uploadResponse.data?.id;

      if (!receiptId) {
        throw new Error(
          "Receipt ID was not returned by the server."
        );
      }

      // --------------------------------------------------------
      // STEP 2: AI processing
      // --------------------------------------------------------

      setAiMessage(
        "🤖 AI is analyzing your receipt..."
      );

      const aiResponse = await api.post(
        `/receipts/${receiptId}/ai-process/`,
        {}
      );

      // --------------------------------------------------------
      // STEP 3: Get AI result
      // --------------------------------------------------------

      const aiData = aiResponse.data?.ai_data;

      if (!aiData) {
        throw new Error(
          "AI data was not returned by the server."
        );
      }

      setAiMessage(
        "✓ Receipt analyzed and expense created successfully."
      );

      return aiData;

    } catch (err) {
      console.error(
        "Receipt/AI error:",
        err.response?.data || err.message
      );

      const serverError =
        err.response?.data?.details ||
        err.response?.data?.error ||
        err.message;

      setAiMessage(
        `Receipt processing failed: ${serverError}`
      );

      return null;

    } finally {
      setAiProcessing(false);
      setSaving(false);
    }
  };

  // ============================================================
  // CLEAR FORM
  // ============================================================

  const clearForm = () => {
    if (receiptPreview) {
      URL.revokeObjectURL(receiptPreview);
    }

    setTitle("");
    setAmount("");
    setDate("");
    setDescription("");
    setCategory("");

    setReceipt(null);
    setReceiptPreview("");

    setEditingId(null);
    setAiMessage("");
  };

  // ============================================================
  // SUBMIT
  // ============================================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    const isEditing = Boolean(editingId);
    const hasReceipt = Boolean(receipt);

    // ========================================================
    // RECEIPT MODE
    // ========================================================

    if (hasReceipt && !isEditing) {
      const aiData =
        await uploadAndProcessReceipt();

      if (aiData) {
        await loadData();

        clearForm();

        alert(
          "Receipt analyzed and expense created successfully!"
        );
      }

      return;
    }

    // ========================================================
    // NORMAL EXPENSE VALIDATION
    // ========================================================

    if (!title.trim()) {
      alert("Please enter an expense title.");
      return;
    }

    if (!amount) {
      alert("Please enter an amount.");
      return;
    }

    if (!date) {
      alert("Please select a date.");
      return;
    }

    if (!category) {
      alert("Please select a category.");
      return;
    }

    setSaving(true);
    setError("");
    setAiMessage("");

    try {
      const expenseData = {
        title: title.trim(),
        amount,
        date,
        description: description.trim(),
        category: Number(category),
      };

      // ======================================================
      // UPDATE EXPENSE
      // ======================================================

      if (isEditing) {
        await api.put(
          `/expenses/${editingId}/`,
          expenseData
        );

        await loadData();

        clearForm();

        alert(
          "Expense updated successfully!"
        );

        return;
      }

      // ======================================================
      // NORMAL EXPENSE
      // ======================================================

      await api.post(
        "/expenses/",
        expenseData
      );

      await loadData();

      clearForm();

      alert(
        "Expense added successfully!"
      );

    } catch (err) {
      console.error(
        "Expense error:",
        err.response?.data || err.message
      );

      const serverError =
        err.response?.data?.detail ||
        err.response?.data?.error ||
        "Failed to save expense.";

      setError(serverError);

    } finally {
      setSaving(false);
    }
  };

  // ============================================================
  // EDIT
  // ============================================================

  const handleEdit = (expense) => {
    setEditingId(expense.id);

    setTitle(expense.title || "");
    setAmount(expense.amount || "");
    setDate(expense.date || "");
    setDescription(expense.description || "");

    const categoryId = getCategoryId(expense);

    setCategory(
      categoryId !== null &&
        categoryId !== undefined
        ? String(categoryId)
        : ""
    );

    removeReceipt();

    setTimeout(() => {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }, 50);
  };

  // ============================================================
  // DELETE
  // ============================================================

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this expense?"
    );

    if (!confirmed) return;

    try {
      setError("");

      await api.delete(
        `/expenses/${id}/`
      );

      await loadData();

    } catch (err) {
      console.error(
        "Delete error:",
        err.response?.data || err.message
      );

      setError(
        "Failed to delete expense."
      );
    }
  };

  // ============================================================
  // FILTERS
  // ============================================================

  const clearFilters = () => {
    setSearch("");
    setFilterCategory("");
    setMinAmount("");
    setMaxAmount("");
    setStartDate("");
    setEndDate("");
    setCurrentPage(1);
  };

  const filteredExpenses = useMemo(() => {
    const searchValue =
      search.toLowerCase().trim();

    return expenses.filter((expense) => {
      const titleValue =
        expense.title?.toLowerCase() || "";

      const descriptionValue =
        expense.description?.toLowerCase() || "";

      const merchantValue =
        expense.merchant?.toLowerCase() || "";

      const expenseAmount =
        Number(expense.amount) || 0;

      const categoryId =
        getCategoryId(expense);

      const matchesSearch =
        !searchValue ||
        titleValue.includes(searchValue) ||
        descriptionValue.includes(searchValue) ||
        merchantValue.includes(searchValue);

      const matchesCategory =
        !filterCategory ||
        Number(categoryId) ===
          Number(filterCategory);

      const matchesMinAmount =
        !minAmount ||
        expenseAmount >= Number(minAmount);

      const matchesMaxAmount =
        !maxAmount ||
        expenseAmount <= Number(maxAmount);

      const matchesStartDate =
        !startDate ||
        expense.date >= startDate;

      const matchesEndDate =
        !endDate ||
        expense.date <= endDate;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesMinAmount &&
        matchesMaxAmount &&
        matchesStartDate &&
        matchesEndDate
      );
    });
  }, [
    expenses,
    search,
    filterCategory,
    minAmount,
    maxAmount,
    startDate,
    endDate,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    filterCategory,
    minAmount,
    maxAmount,
    startDate,
    endDate,
  ]);

  // ============================================================
  // PAGINATION
  // ============================================================

  const totalPages = Math.ceil(
    filteredExpenses.length /
      ITEMS_PER_PAGE
  );

  const paginatedExpenses =
    filteredExpenses.slice(
      (currentPage - 1) *
        ITEMS_PER_PAGE,
      currentPage *
        ITEMS_PER_PAGE
    );

  // ============================================================
  // STATISTICS
  // ============================================================

  const totalAmount = expenses.reduce(
    (total, expense) =>
      total +
      (Number(expense.amount) || 0),
    0
  );

  // ============================================================
  // CATEGORY CHART
  // ============================================================

  const categoryData = categories
    .map((cat) => {
      const total = expenses
        .filter(
          (expense) =>
            Number(
              getCategoryId(expense)
            ) === Number(cat.id)
        )
        .reduce(
          (sum, expense) =>
            sum +
            (Number(expense.amount) || 0),
          0
        );

      return {
        name: cat.name,
        amount: total,
      };
    })
    .filter(
      (item) => item.amount > 0
    );

  // ============================================================
  // MONTHLY CHART
  // ============================================================

  const monthlyData = Object.values(
    expenses.reduce(
      (data, expense) => {
        const month =
          expense.date?.substring(
            0,
            7
          );

        if (!month) {
          return data;
        }

        if (!data[month]) {
          data[month] = {
            month,
            amount: 0,
          };
        }

        data[month].amount +=
          Number(expense.amount) || 0;

        return data;
      },
      {}
    )
  ).sort((a, b) =>
    a.month.localeCompare(
      b.month
    )
  );

  // ============================================================
  // LOADING
  // ============================================================

  if (loading) {
    return (
      <>
        <Navbar />

        <div className="dashboard-loading">
          <div className="loading-spinner"></div>

          <p>
            Loading dashboard...
          </p>
        </div>
      </>
    );
  }

  // ============================================================
  // UI
  // ============================================================

  return (
    <>
      <Navbar />

      <main className="dashboard">

        {/* HEADER */}

        <section className="dashboard-header">

          <span className="dashboard-label">
            PERSONAL FINANCE
          </span>

          <h1>
            Smart Expense Tracker
          </h1>

          <p>
            Track your spending, analyze
            your habits, and let AI handle
            your receipts.
          </p>

        </section>

        {/* ERROR */}

        {error && (
          <div className="error-message">

            <span>⚠️</span>

            <p>{error}</p>

            <button
              type="button"
              onClick={loadData}
            >
              Retry
            </button>

          </div>
        )}

        {/* STATISTICS */}

        <section className="stats">

          <div className="stat-card stat-blue">

            <div className="stat-icon">
              📊
            </div>

            <div>
              <h3>
                Total Expenses
              </h3>

              <p>
                {expenses.length}
              </p>
            </div>

          </div>

          <div className="stat-card stat-green">

            <div className="stat-icon">
              💰
            </div>

            <div>
              <h3>
                Total Amount
              </h3>

              <p>
                Rs.{" "}
                {totalAmount.toFixed(2)}
              </p>
            </div>

          </div>

          <div className="stat-card stat-purple">

            <div className="stat-icon">
              🏷️
            </div>

            <div>
              <h3>
                Categories
              </h3>

              <p>
                {categories.length}
              </p>
            </div>

          </div>

        </section>

        {/* CHARTS */}

        <section className="charts-section">

          <div className="chart-card">

            <div className="chart-header">

              <h2>
                Category Spending
              </h2>

              <p>
                Where your money is going
              </p>

            </div>

            {categoryData.length === 0 ? (
              <div className="empty-chart">

                <span>📊</span>

                <p>
                  No spending data yet
                </p>

              </div>
            ) : (
              <ResponsiveContainer
                width="100%"
                height={320}
              >
                <PieChart>

                  <Pie
                    data={categoryData}
                    dataKey="amount"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={65}
                    outerRadius={105}
                  >
                    {categoryData.map(
                      (_, index) => (
                        <Cell
                          key={index}
                          fill={
                            COLORS[
                              index %
                                COLORS.length
                            ]
                          }
                        />
                      )
                    )}
                  </Pie>

                  <Tooltip
                    formatter={(value) =>
                      `Rs. ${Number(
                        value
                      ).toFixed(2)}`
                    }
                  />

                  <Legend />

                </PieChart>
              </ResponsiveContainer>
            )}

          </div>

          <div className="chart-card">

            <div className="chart-header">

              <h2>
                Monthly Spending
              </h2>

              <p>
                Your spending trend
              </p>

            </div>

            {monthlyData.length === 0 ? (
              <div className="empty-chart">

                <span>📊</span>

                <p>
                  No spending data yet
                </p>

              </div>
            ) : (
              <ResponsiveContainer
                width="100%"
                height={320}
              >
                <BarChart
                  data={monthlyData}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis dataKey="month" />

                  <YAxis />

                  <Tooltip
                    formatter={(value) =>
                      `Rs. ${Number(
                        value
                      ).toFixed(2)}`
                    }
                  />

                  <Bar
                    dataKey="amount"
                    name="Spending"
                    fill="#4f46e5"
                    radius={[
                      8,
                      8,
                      0,
                      0,
                    ]}
                  />

                </BarChart>
              </ResponsiveContainer>
            )}

          </div>

        </section>

        {/* FILTERS */}

        <section className="filters-card">

          <div className="filters-header">

            <div>

              <h2>
                Find Expenses
              </h2>

              <p>
                Search and filter your
                transactions.
              </p>

            </div>

            <button
              type="button"
              className="clear-filters-btn"
              onClick={
                clearFilters
              }
            >
              Clear Filters
            </button>

          </div>

          <div className="filters-grid">

            <div className="form-group">

              <label>
                Search
              </label>

              <input
                type="text"
                placeholder="Search title or description..."
                value={search}
                onChange={(e) =>
                  setSearch(
                    e.target.value
                  )
                }
              />

            </div>

            <div className="form-group">

              <label>
                Category
              </label>

              <select
                value={
                  filterCategory
                }
                onChange={(e) =>
                  setFilterCategory(
                    e.target.value
                  )
                }
              >
                <option value="">
                  All Categories
                </option>

                {categories.map(
                  (cat) => (
                    <option
                      key={cat.id}
                      value={cat.id}
                    >
                      {cat.name}
                    </option>
                  )
                )}

              </select>

            </div>

            <div className="form-group">

              <label>
                Minimum Amount
              </label>

              <input
                type="number"
                min="0"
                placeholder="e.g. 100"
                value={minAmount}
                onChange={(e) =>
                  setMinAmount(
                    e.target.value
                  )
                }
              />

            </div>

            <div className="form-group">

              <label>
                Maximum Amount
              </label>

              <input
                type="number"
                min="0"
                placeholder="e.g. 5000"
                value={maxAmount}
                onChange={(e) =>
                  setMaxAmount(
                    e.target.value
                  )
                }
              />

            </div>

            <div className="form-group">

              <label>
                From Date
              </label>

              <input
                type="date"
                value={startDate}
                onChange={(e) =>
                  setStartDate(
                    e.target.value
                  )
                }
              />

            </div>

            <div className="form-group">

              <label>
                To Date
              </label>

              <input
                type="date"
                value={endDate}
                onChange={(e) =>
                  setEndDate(
                    e.target.value
                  )
                }
              />

            </div>

          </div>

          <div className="filter-result">

            Showing{" "}
            <strong>
              {filteredExpenses.length}
            </strong>{" "}
            of{" "}
            <strong>
              {expenses.length}
            </strong>{" "}
            expenses

          </div>

        </section>

        {/* EXPENSE FORM */}

        <section className="expense-form">

          <div className="form-heading">

            <h2>
              {editingId
                ? "Update Expense"
                : "Add New Expense"}
            </h2>

            <p>
              Add your expense manually or
              upload a receipt for AI analysis.
            </p>

          </div>

          <form
            onSubmit={handleSubmit}
          >

            {/* MANUAL FIELDS */}

            <div className="form-row">

              <div className="form-group">

                <label>
                  Expense Title
                </label>

                <input
                  type="text"
                  placeholder="e.g. Lunch"
                  value={title}
                  onChange={(e) =>
                    setTitle(
                      e.target.value
                    )
                  }
                  disabled={Boolean(
                    receipt
                  )}
                  required={!receipt}
                />

              </div>

              <div className="form-group">

                <label>
                  Amount
                </label>

                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="e.g. 500"
                  value={amount}
                  onChange={(e) =>
                    setAmount(
                      e.target.value
                    )
                  }
                  disabled={Boolean(
                    receipt
                  )}
                  required={!receipt}
                />

              </div>

            </div>

            <div className="form-row">

              <div className="form-group">

                <label>
                  Date
                </label>

                <input
                  type="date"
                  value={date}
                  onChange={(e) =>
                    setDate(
                      e.target.value
                    )
                  }
                  disabled={Boolean(
                    receipt
                  )}
                  required={!receipt}
                />

              </div>

              <div className="form-group">

                <label>
                  Category
                </label>

                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(
                      e.target.value
                    )
                  }
                  disabled={Boolean(
                    receipt
                  )}
                  required={!receipt}
                >

                  <option value="">
                    Select Category
                  </option>

                  {categories.map(
                    (cat) => (
                      <option
                        key={cat.id}
                        value={cat.id}
                      >
                        {cat.name}
                      </option>
                    )
                  )}

                </select>

              </div>

            </div>

            <div className="form-group full-width">

              <label>
                Description
              </label>

              <textarea
                rows="3"
                placeholder="Add a short description..."
                value={description}
                onChange={(e) =>
                  setDescription(
                    e.target.value
                  )
                }
                disabled={Boolean(
                  receipt
                )}
              />

            </div>

            {/* RECEIPT */}

            <div className="receipt-upload">

              <h3>
                🤖 AI Receipt Analysis
              </h3>

              <p>
                Upload a receipt and AI will
                automatically create the expense.
              </p>

              {!receiptPreview ? (
                <label className="upload-box">

                  <div className="upload-icon">
                    📎
                  </div>

                  <h4>
                    Upload receipt
                  </h4>

                  <p>
                    Click to browse an image
                  </p>

                  <span>
                    PNG, JPG or JPEG · Max 5MB
                  </span>

                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg"
                    onChange={
                      handleReceiptChange
                    }
                    hidden
                  />

                </label>
              ) : (
                <div className="receipt-preview">

                  <img
                    src={
                      receiptPreview
                    }
                    alt="Receipt preview"
                  />

                  <div className="receipt-info">

                    <strong>
                      {receipt?.name}
                    </strong>

                    <span>
                      {receipt
                        ? (
                            receipt.size /
                            1024
                          ).toFixed(1)
                        : "0"}{" "}
                      KB
                    </span>

                    <button
                      type="button"
                      className="remove-receipt"
                      onClick={
                        removeReceipt
                      }
                      disabled={
                        saving ||
                        aiProcessing
                      }
                    >
                      Remove
                    </button>

                  </div>

                </div>
              )}

              {aiMessage && (
                <div
                  className={
                    aiMessage.startsWith("✓")
                      ? "ai-success"
                      : "ai-status"
                  }
                >

                  {aiProcessing && (
                    <span className="ai-spinner"></span>
                  )}

                  <span>
                    {aiMessage}
                  </span>

                </div>
              )}

            </div>

            {/* BUTTONS */}

            <div className="form-actions">

              <button
                type="submit"
                className="add-btn"
                disabled={
                  saving ||
                  aiProcessing
                }
              >
                {aiProcessing
                  ? "🤖 Analyzing Receipt..."
                  : saving
                  ? "Saving..."
                  : editingId
                  ? "Update Expense"
                  : receipt
                  ? "🤖 Upload & Analyze Receipt"
                  : "Add Expense"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={
                    clearForm
                  }
                  disabled={
                    saving ||
                    aiProcessing
                  }
                >
                  Cancel
                </button>
              )}

            </div>

          </form>

        </section>

        {/* EXPENSE LIST */}

        <section className="expense-list-section">

          <div className="section-heading">

            <div>

              <h2>
                Your Expenses
              </h2>

              <p>
                Recent transactions and
                spending details
              </p>

            </div>

            <span className="expense-count">

              {filteredExpenses.length}{" "}
              {filteredExpenses.length === 1
                ? "expense"
                : "expenses"}

            </span>

          </div>

          {filteredExpenses.length === 0 ? (
            <div className="no-expenses">

              <span>
                🔍
              </span>

              <h3>
                No expenses found
              </h3>

              <p>
                Add an expense or change
                your filters.
              </p>

            </div>
          ) : (
            <div className="expenses">

              {paginatedExpenses.map(
                (expense) => {

                  const receiptData =
                    receipts.find(
                      (item) =>
                        Number(
                          item.expense
                        ) ===
                        Number(
                          expense.id
                        )
                    );

                  return (
                    <div
                      className="expense-card"
                      key={expense.id}
                    >

                      <div className="expense-header">

                        <div>

                          <span className="expense-title">
                            {expense.title}
                          </span>

                          <p className="expense-date">
                            📅{" "}
                            {expense.date}
                          </p>

                        </div>

                        <span className="amount">
                          Rs.{" "}
                          {expense.amount}
                        </span>

                      </div>

                      <span className="category">
                        {getCategoryName(
                          expense
                        )}
                      </span>

                      {expense.description && (
                        <p className="description">
                          {
                            expense.description
                          }
                        </p>
                      )}

                      {receiptData?.image && (
                        <div className="expense-receipt">

                          <img
                            src={
                              receiptData.image
                            }
                            alt="Expense receipt"
                            className="receipt-image"
                          />

                          <a
                            href={
                              receiptData.image
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="view-receipt"
                          >
                            📎 View Receipt
                          </a>

                        </div>
                      )}

                      {receiptData?.ai_processed && (
                        <div className="ai-badge">
                          ✨ AI analyzed
                        </div>
                      )}

                      <div className="expense-actions">

                        <button
                          type="button"
                          className="edit-btn"
                          onClick={() =>
                            handleEdit(
                              expense
                            )
                          }
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="delete-btn"
                          onClick={() =>
                            handleDelete(
                              expense.id
                            )
                          }
                        >
                          Delete
                        </button>

                      </div>

                    </div>
                  );
                }
              )}

            </div>
          )}

          {/* PAGINATION */}

          {totalPages > 1 && (
            <div className="pagination">

              <button
                type="button"
                disabled={
                  currentPage === 1
                }
                onClick={() =>
                  setCurrentPage(
                    (page) =>
                      page - 1
                  )
                }
              >
                ← Previous
              </button>

              <div className="page-numbers">

                {Array.from(
                  {
                    length:
                      totalPages,
                  },
                  (_, index) => (
                    <button
                      type="button"
                      key={
                        index + 1
                      }
                      className={
                        currentPage ===
                        index + 1
                          ? "active-page"
                          : ""
                      }
                      onClick={() =>
                        setCurrentPage(
                          index + 1
                        )
                      }
                    >
                      {index + 1}
                    </button>
                  )
                )}

              </div>

              <button
                type="button"
                disabled={
                  currentPage ===
                  totalPages
                }
                onClick={() =>
                  setCurrentPage(
                    (page) =>
                      page + 1
                  )
                }
              >
                Next →
              </button>

            </div>
          )}

        </section>

      </main>
    </>
  );
}

export default Dashboard; 