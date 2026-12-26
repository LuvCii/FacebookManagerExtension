import { ActivityResultIcon } from "../common/ActivityResultIcon"
import { recentActivities } from "../../data/dashboard"

export function ActivityFeed() {
  return (
    <ul className="divide-y divide-line">
      {recentActivities.map((activity) => (
        <li
          key={activity.id}
          className="flex items-center gap-3 py-3 first:pt-1 last:pb-0"
        >
          <ActivityResultIcon result={activity.result} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm text-foreground">
              <span className="font-medium">{activity.user}</span>{" "}
              <span className="text-muted">{activity.action}</span>{" "}
              <span className="font-medium">{activity.target}</span>
            </div>
          </div>
          <span className="shrink-0 text-xs text-faint">{activity.time}</span>
        </li>
      ))}
    </ul>
  )
}
