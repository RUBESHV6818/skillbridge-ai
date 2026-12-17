const Resume = require('../models/Resume');
const Application = require('../models/Application');
const InterviewSession = require('../models/InterviewSession');
const PlatformSettings = require('../models/PlatformSettings');
const ReadinessSnapshot = require('../models/ReadinessSnapshot');
const Roadmap = require('../models/Roadmap');

const STATUS_LABELS = {
  wishlist: 'Wishlist', applied: 'Applied', oa: 'Online Assessment',
  interview: 'Interview', offer: 'Offer Received', rejected: 'Archived',
};

exports.getDashboard = async (req, res, next) => {
  try {
    const [resumes, applications, interview, platformSettings, roadmap] = await Promise.all([
      Resume.find({ user: req.user._id }).sort({ isPrimary: -1, uploadedAt: -1 }),
      Application.find({ user: req.user._id }).sort({ updatedAt: -1, createdAt: -1 }),
      InterviewSession.findOne({ user: req.user._id, completedAt: { $ne: null } }).sort({ completedAt: -1 }),
      PlatformSettings.findOne({ key: 'global' }).select('compositeWeights'),
      Roadmap.findOne({ user: req.user._id }),
    ]);
    const primaryResume = resumes.find((resume) => resume.isPrimary) || resumes[0] || null;
    const targetRole = req.user.targetRoleConfirmed ? String(req.user.targetRole || '').trim() : '';
    const reviewedResumes = resumes
      .filter((resume) => Number.isFinite(resume.aiResumeIntelligence?.result?.overallScore))
      .sort((left, right) => new Date(right.aiResumeIntelligence?.analyzedAt || 0) - new Date(left.aiResumeIntelligence?.analyzedAt || 0));
    const savedReviewResume = primaryResume && Number.isFinite(primaryResume.aiResumeIntelligence?.result?.overallScore)
      ? primaryResume
      : reviewedResumes[0] || null;
    const savedReview = savedReviewResume?.aiResumeIntelligence;
    const savedResumeReview = savedReview ? {
      score: savedReview.result.overallScore,
      fileName: savedReviewResume.fileName,
      targetRole: savedReview.targetRole || savedReview.result.targetRole || '',
      analyzedAt: savedReview.analyzedAt || null,
    } : null;
    const skillAnalysis = primaryResume?.aiRoleAnalysis?.targetRole === targetRole
      ? primaryResume.aiRoleAnalysis.result
      : null;
    const resumeReview = primaryResume?.aiResumeIntelligence?.result;
    const resumeReviewMatchesRole = resumeReview?.targetRole === targetRole;
    const weights = platformSettings?.compositeWeights || { resumeScoreWeight: 40, mockInterviewWeight: 35, skillAlignmentWeight: 25 };
    const scores = {
      resumeScore: resumeReviewMatchesRole && Number.isFinite(resumeReview?.overallScore) ? resumeReview.overallScore : null,
      interviewScore: Number.isFinite(interview?.evaluation?.overallScore) ? interview.evaluation.overallScore : null,
      skillScore: skillAnalysis?.resumeSkillCoverage ?? null,
      resumeWeight: weights.resumeScoreWeight,
      interviewWeight: weights.mockInterviewWeight,
      skillWeight: weights.skillAlignmentWeight,
    };
    const weighted = [
      [scores.resumeScore, scores.resumeWeight],
      [scores.interviewScore, scores.interviewWeight],
      [scores.skillScore, scores.skillWeight],
    ].filter(([score, weight]) => Number.isFinite(score) && Number.isFinite(weight) && weight > 0);
    const healthScore = weighted.length
      ? Math.round(weighted.reduce((sum, [score, weight]) => sum + score * weight, 0) / weighted.reduce((sum, [, weight]) => sum + weight, 0))
      : null;

    const roadmapTasks = roadmap?.weeks?.flatMap((week) => week.tasks || []) || [];
    const completedRoadmapTasks = roadmapTasks.filter((task) => task.completed).length;
    const roadmapProgress = roadmapTasks.length
      ? Math.round((completedRoadmapTasks / roadmapTasks.length) * 100)
      : null;

    let progressTimeline = [];
    if (healthScore !== null || roadmapProgress !== null) {
      const today = new Date().toISOString().slice(0, 10);
      const cutoff = new Date();
      cutoff.setUTCDate(cutoff.getUTCDate() - 90);
      try {
        await ReadinessSnapshot.findOneAndUpdate(
          { user: req.user._id, targetRole, snapshotDate: today },
          {
            $set: {
              healthScore,
              resumeScore: scores.resumeScore,
              interviewScore: scores.interviewScore,
              skillScore: scores.skillScore,
              roadmapProgress,
            },
            $setOnInsert: { user: req.user._id, targetRole, snapshotDate: today },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );

        const snapshots = await ReadinessSnapshot.find({
          user: req.user._id,
          targetRole,
          snapshotDate: { $gte: cutoff.toISOString().slice(0, 10) },
        }).sort({ snapshotDate: -1 }).lean();

        // Keep one point per saved date so roadmap task changes become visible day by day.
        progressTimeline = snapshots
          .reverse()
          .map((snapshot) => ({
            date: new Date(`${snapshot.snapshotDate}T00:00:00.000Z`).toLocaleDateString('en-IN', {
              month: 'short', day: 'numeric', timeZone: 'UTC',
            }),
            overall: snapshot.healthScore,
            resume: snapshot.resumeScore,
            interview: snapshot.interviewScore,
            roadmap: snapshot.roadmapProgress,
          }));
      } catch (snapshotError) {
        // A history-storage issue should not prevent the dashboard's current scores from loading.
        console.warn('Could not save or load dashboard readiness history:', snapshotError.message);
      }
    }
    const nextActions = [];
    const nextRoadmapTask = roadmap?.weeks
      ?.flatMap((week) => (week.tasks || []).map((task) => ({ week, task })))
      .find(({ task }) => !task.completed);
    if (!primaryResume) nextActions.push({ id: 'upload-resume', title: 'Add a resume for review', description: 'Upload a PDF or DOCX so SkillBridge can analyze the extracted resume text.', category: 'Resume', priority: 'high', estTime: '5 mins', actionUrl: '/resumes', actionText: 'Upload resume' });
    else if (!resumeReviewMatchesRole || !resumeReview) nextActions.push({ id: 'review-resume', title: 'Generate an AI resume review', description: `Your primary resume is ${primaryResume.fileName}. Run its AI review to refresh your resume score.`, category: 'Resume', priority: 'high', estTime: '5 mins', actionUrl: '/resume-intelligence', actionText: 'Review resume' });
    if (!targetRole) nextActions.push({ id: 'set-target-role', title: 'Choose a target role', description: 'Save the role you want so role alignment and roadmap suggestions are relevant.', category: 'Profile', priority: 'high', estTime: '2 mins', actionUrl: '/profile', actionText: 'Set target role' });
    else if (primaryResume && !skillAnalysis) nextActions.push({ id: 'analyze-role', title: `Analyze your resume for ${targetRole}`, description: 'Create a role-specific AI skill-gap analysis for the dashboard.', category: 'Skill Gap', priority: 'high', estTime: '2 mins', actionUrl: '/skill-gap', actionText: 'Analyze role fit' });
    else if (nextRoadmapTask) nextActions.push({
      id: `roadmap-${nextRoadmapTask.task.id}`,
      title: nextRoadmapTask.task.text,
      description: `Next in Week ${nextRoadmapTask.week.weekNumber}: ${nextRoadmapTask.week.title}. Continue the saved plan for ${roadmap.targetRole || targetRole}.`,
      category: 'Learning Roadmap', priority: 'medium',
      estTime: nextRoadmapTask.task.duration || '30 mins',
      actionUrl: '/learning-roadmap', actionText: 'Continue roadmap',
    });
    else if (roadmap && roadmapTasks.length) nextActions.push({
      id: 'roadmap-complete', title: 'Review your completed learning roadmap',
      description: 'All saved roadmap tasks are complete. Review your progress and refresh your role analysis when you have new evidence.',
      category: 'Learning Roadmap', priority: 'medium', estTime: '5 mins',
      actionUrl: '/learning-roadmap', actionText: 'Review roadmap',
    });
    else if (skillAnalysis?.priorityActions?.length) nextActions.push({ id: 'close-skill-gap', title: skillAnalysis.priorityActions[0].title, description: skillAnalysis.priorityActions[0].reason || 'Work on the highest-priority gap in your role analysis.', category: 'Learning Roadmap', priority: 'medium', estTime: '30 mins', actionUrl: '/learning-roadmap', actionText: 'Open roadmap' });
    if (!interview) nextActions.push({ id: 'practice-interview', title: 'Try a written interview drill', description: 'Practice questions for your role and review your saved interview feedback.', category: 'Practice', priority: 'medium', estTime: '15 mins', actionUrl: '/mock-interview', actionText: 'Start a drill' });
    if (!applications.length) nextActions.push({ id: 'track-application', title: 'Track your first application', description: 'Keep application stages and notes together in your placement tracker.', category: 'Applications', priority: 'medium', estTime: '2 mins', actionUrl: '/placement-tracker', actionText: 'Open tracker' });

    res.json({
      healthScore,
      healthBreakdown: scores,
      targetRole: targetRole || null,
      savedResumeReview,
      resumeReviewMatchesRole,
      analysisSources: {
        resumeReview: resumeReviewMatchesRole ? resumeReview?.analysisProvider || null : null,
        skillGap: skillAnalysis?.analysisProvider || null,
        interview: interview?.evaluation?.analysisProvider || null,
      },
      hasResume: Boolean(primaryResume),
      primaryResumeName: primaryResume?.fileName || null,
      latestInterviewAt: interview?.completedAt || null,
      stats: {
        appliedJobs: applications.filter((item) => item.status === 'applied').length,
        assessments: applications.filter((item) => item.status === 'oa').length,
        interviewsScheduled: applications.filter((item) => item.status === 'interview').length,
        offersCount: applications.filter((item) => item.status === 'offer').length,
      },
      progressTimeline,
      roadmapProgress,
      completedRoadmapTasks,
      totalRoadmapTasks: roadmapTasks.length,
      nextActions,
      recentApplications: applications.slice(0, 5).map((item) => ({
        id: item._id.toString(), company: item.company, role: item.role,
        package: item.package || 'Not provided', appliedDate: item.appliedDate,
        status: item.status, nextStep: `Current stage: ${STATUS_LABELS[item.status] || item.status}`,
      })),
    });
  } catch (err) { next(err); }
};
