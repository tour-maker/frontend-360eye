import { useState, useEffect } from "react";
import { submitApplication } from "../../services/careerService";

const FALLBACK_QUESTIONS = [
  { label: "Full Name", fieldType: "text", required: true, questionOrder: 1 },
  { label: "Contact Number", fieldType: "phone", required: true, questionOrder: 2 },
  { label: "Email Address", fieldType: "email", required: true, questionOrder: 3 },
  { label: "Total Work Experience (in years)", fieldType: "text", required: true, questionOrder: 4 },
  { label: "Upload Resume (PDF format)", fieldType: "file", required: true, questionOrder: 5 },
  { label: "Portfolio URL", fieldType: "textarea", required: false, questionOrder: 6 },
];

const ApplicationModal = ({ roles, preselectedRoleId, onClose }) => {
  const [selectedRoleId, setSelectedRoleId] = useState(preselectedRoleId || "");
  const [answers, setAnswers] = useState({});
  const [files, setFiles] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const selectedRole = roles.find((r) => r._id === selectedRoleId);
  const questions = selectedRole
    ? [...((selectedRole.questions || []).filter((q) => !/which profile/i.test(q.label)).length ? selectedRole.questions : FALLBACK_QUESTIONS)].sort((a, b) => a.questionOrder - b.questionOrder)
    : [];
  const renderedQuestions = questions.filter((q) => !/which profile/i.test(q.label));

  useEffect(() => {
    setFiles({});
    if (selectedRole) {
      const profileQuestion = (selectedRole.questions || []).find((q) => /which profile/i.test(q.label));
      if (profileQuestion) {
        setAnswers({ [profileQuestion.label]: selectedRole.title });
        return;
      }
    }
    setAnswers({});
  }, [selectedRoleId]);

  const handleTextChange = (label, value) => {
    setAnswers((prev) => ({ ...prev, [label]: value }));
  };

  const handleFileChange = (label, file) => {
    setFiles((prev) => ({ ...prev, [label]: file }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRoleId) {
      setError("Please select a role.");
      return;
    }
    setError("");
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("roleId", selectedRoleId);

      const answerPayload = questions.map((q) => ({
        label: q.label,
        fieldType: q.fieldType,
        value: q.fieldType === "file" ? "" : (answers[q.label] || ""),
      }));
      formData.append("answers", JSON.stringify(answerPayload));

      questions.forEach((q) => {
        if (q.fieldType === "file" && files[q.label]) {
          formData.append(q.label, files[q.label]);
        }
      });

      await submitApplication(formData);
      setSubmitted(true);
    } catch (err) {
      setError("Something went wrong. Please try again.");
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div
        className="bg-[#0f0f0e] sm:rounded-lg max-w-xl w-full border border-[#232320] shadow-2xl flex flex-col text-white" data-black-form="1"
        style={{ maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-7 pt-5 pb-4 border-b border-[#232320] flex justify-between items-start">
          <div><p className="uppercase tracking-[0.25em] text-[10px] text-[#86BA3A] font-mono mb-1">Job application</p><h3 className="text-lg sm:text-xl font-bold leading-snug text-white">Apply Now</h3></div>
          <button onClick={onClose} className="text-white hover:text-[#86BA3A] text-2xl leading-none px-1">×</button>
        </div>

        <div className="overflow-y-auto px-5 sm:px-7 py-5" style={{ maxHeight: "75vh" }}>
          {submitted ? (
            <div className="text-center py-10">
              <p className="text-[#86BA3A] text-lg font-medium">Application submitted successfully!</p>
              <p className="text-white mt-2 text-sm">We'll get back to you soon.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!selectedRoleId && (
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-white mb-1.5">Position Applying For *</label>
                  <select
                    value={selectedRoleId}
                    onChange={(e) => setSelectedRoleId(e.target.value)}
                    required
                    className="w-full rounded-md border border-[#2c2c28] bg-[#151513] text-white px-3 py-2.5 text-sm placeholder:text-white/40 focus:border-[#86BA3A] focus:outline-none"
                  >
                    <option value="">Select a role</option>
                    {roles.map((r) => (
                      <option key={r._id} value={r._id}>{r.title}</option>
                    ))}
                  </select>
                </div>
              )}


              {questions.map((q) => (
                <div key={q.label}>
                  <label className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-white mb-1.5">
                    {q.label} {q.required && "*"}
                  </label>
                  {q.helpText && <p className="text-xs text-white/70 mb-1">{q.helpText}</p>}
                  {q.fieldType === "textarea" ? (
                    <textarea
                      required={q.required}
                      value={answers[q.label] || ""}
                      onChange={(e) => handleTextChange(q.label, e.target.value)}
                      rows={3}
                      className="w-full rounded-md border border-[#2c2c28] bg-[#151513] text-white px-3 py-2.5 text-sm placeholder:text-white/40 focus:border-[#86BA3A] focus:outline-none"
                    />
                  ) : q.fieldType === "file" ? (
                    <input
                      type="file"
                      accept="application/pdf"
                      required={q.required}
                      onChange={(e) => handleFileChange(q.label, e.target.files[0])}
                      className="w-full text-sm text-white file:mr-3 file:py-2 file:px-4 file:rounded-sm file:border-0 file:bg-[#86BA3A] file:text-black file:font-mono file:text-xs file:uppercase file:tracking-widest file:font-semibold"
                    />
                  ) : q.fieldType === "select" ? (
                    <select
                      required={q.required}
                      value={answers[q.label] || ""}
                      onChange={(e) => handleTextChange(q.label, e.target.value)}
                      className="w-full rounded-md border border-[#2c2c28] bg-[#151513] text-white px-3 py-2.5 text-sm placeholder:text-white/40 focus:border-[#86BA3A] focus:outline-none"
                    >
                      <option value="">Select an option</option>
                      {(q.options || []).map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={q.fieldType === "email" ? "email" : q.fieldType === "phone" ? "tel" : q.fieldType === "url" ? "url" : "text"}
                      required={q.required}
                      value={answers[q.label] || ""}
                      onChange={(e) => handleTextChange(q.label, e.target.value)}
                      className="w-full rounded-md border border-[#2c2c28] bg-[#151513] text-white px-3 py-2.5 text-sm placeholder:text-white/40 focus:border-[#86BA3A] focus:outline-none"
                    />
                  )}
                </div>
              ))}

              {error && <p className="text-red-400 text-sm">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#86BA3A] text-black py-3 rounded-sm font-mono uppercase text-xs tracking-widest font-semibold hover:bg-[#75a52f] transition-colors disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Application"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ApplicationModal;
