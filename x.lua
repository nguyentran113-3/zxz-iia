-- LocalScript: Bike Drag 201m - Full HUD (Bật/Tắt HUD, Boost, Đồng hồ 201m, Speed 1x-1000x, Auto-detect Bike)
-- Đặt trong: StarterPlayer > StarterPlayerScripts (Roblox Studio)
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")

-- Cấu hình
local MIN_MULT = 1
local MAX_MULT = 1000
local TRACK_DISTANCE = 201
local STUD_TO_M = 0.28
local currentMult = 1
local boostEnabled = false
local hudVisible = true

-- Trạng thái chạy 201m
local runActive = false
local runFinished = false
local runStartTime = 0
local runElapsed = 0
local runDistance = 0
local bestTime = nil
local lastSeatPos = nil
local lastDiagText = "Xe: Chưa ngồi xe | Best: --"

-- Xóa HUD cũ nếu respawn
local old = playerGui:FindFirstChild("BikeDrag201HUD")
if old then
	old:Destroy()
end

local gui = Instance.new("ScreenGui")
gui.Name = "BikeDrag201HUD"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.DisplayOrder = 50
gui.Parent = playerGui

-- Nút nổi Bật/Tắt HUD
local toggleHudBtn = Instance.new("TextButton")
toggleHudBtn.Name = "ToggleHudBtn"
toggleHudBtn.Size = UDim2.fromOffset(118, 38)
toggleHudBtn.Position = UDim2.new(0, 16, 0.5, -135)
toggleHudBtn.BackgroundColor3 = Color3.fromRGB(18, 22, 31)
toggleHudBtn.TextColor3 = Color3.fromRGB(0, 225, 255)
toggleHudBtn.Font = Enum.Font.GothamBold
toggleHudBtn.TextSize = 14
toggleHudBtn.Text = "HUD: BẬT"
toggleHudBtn.Active = true
toggleHudBtn.Draggable = true
toggleHudBtn.Parent = gui
Instance.new("UICorner", toggleHudBtn).CornerRadius = UDim.new(0, 10)

local hudStroke = Instance.new("UIStroke", toggleHudBtn)
hudStroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
hudStroke.Color = Color3.fromRGB(0, 210, 255)
hudStroke.Thickness = 1.5

-- Khung HUD chính
local panel = Instance.new("Frame")
panel.Name = "MainPanel"
panel.Size = UDim2.fromOffset(356, 238)
panel.Position = UDim2.new(0.5, -178, 0.78, -119)
panel.BackgroundColor3 = Color3.fromRGB(15, 18, 26)
panel.BorderSizePixel = 0
panel.Active = true
panel.Draggable = true
panel.ClipsDescendants = false
panel.Parent = gui
Instance.new("UICorner", panel).CornerRadius = UDim.new(0, 14)

local panelStroke = Instance.new("UIStroke", panel)
panelStroke.Color = Color3.fromRGB(0, 210, 255)
panelStroke.Thickness = 1.5
panelStroke.Transparency = 0.2

local function makeLabel(parent, name, size, pos, text, color, alignX, font)
	local lbl = Instance.new("TextLabel")
	lbl.Name = name
	lbl.Size = size
	lbl.Position = pos
	lbl.BackgroundTransparency = 1
	lbl.Text = text
	lbl.TextColor3 = color or Color3.fromRGB(240, 246, 255)
	lbl.TextXAlignment = alignX or Enum.TextXAlignment.Left
	lbl.Font = font or Enum.Font.GothamBold
	lbl.TextScaled = true
	lbl.Parent = parent

	local constraint = Instance.new("UITextSizeConstraint")
	constraint.MinTextSize = 10
	constraint.MaxTextSize = 22
	constraint.Parent = lbl
	return lbl
end

local function makeButton(parent, name, size, pos, text, bgColor)
	local btn = Instance.new("TextButton")
	btn.Name = name
	btn.Size = size
	btn.Position = pos
	btn.BackgroundColor3 = bgColor
	btn.TextColor3 = Color3.new(1, 1, 1)
	btn.Font = Enum.Font.GothamBold
	btn.TextScaled = true
	btn.Text = text
	btn.AutoButtonColor = true
	btn.Parent = parent
	Instance.new("UICorner", btn).CornerRadius = UDim.new(0, 8)

	local constraint = Instance.new("UITextSizeConstraint")
	constraint.MinTextSize = 10
	constraint.MaxTextSize = 16
	constraint.Parent = btn
	return btn
end

-- Header
makeLabel(panel, "Title", UDim2.new(0.62, -14, 0, 28), UDim2.fromOffset(14, 10), "BIKE DRAG 201M", Color3.fromRGB(255, 255, 255))
local multBadge = makeLabel(panel, "MultBadge", UDim2.new(0.26, 0, 0, 26), UDim2.new(0.71, 0, 0, 11), "1x", Color3.fromRGB(0, 225, 255), Enum.TextXAlignment.Right)

-- Hàng thông số
local speedLbl = makeLabel(panel, "SpeedLbl", UDim2.new(0.34, -10, 0, 22), UDim2.fromOffset(14, 44), "0 KM/H", Color3.fromRGB(125, 211, 252))
local distLbl = makeLabel(panel, "DistLbl", UDim2.new(0.33, 0, 0, 22), UDim2.new(0.34, 0, 0, 44), "0.0 / 201m", Color3.fromRGB(255, 255, 255), Enum.TextXAlignment.Center)
local timeLbl = makeLabel(panel, "TimeLbl", UDim2.new(0.31, -14, 0, 22), UDim2.new(0.67, 0, 0, 44), "0.00s", Color3.fromRGB(74, 222, 128), Enum.TextXAlignment.Right)

-- Thanh tiến trình 201m
local progBg = Instance.new("Frame")
progBg.Name = "ProgBg"
progBg.Size = UDim2.new(1, -28, 0, 10)
progBg.Position = UDim2.fromOffset(14, 72)
progBg.BackgroundColor3 = Color3.fromRGB(30, 38, 54)
progBg.BorderSizePixel = 0
progBg.Parent = panel
Instance.new("UICorner", progBg).CornerRadius = UDim.new(1, 0)

local progFill = Instance.new("Frame")
progFill.Name = "ProgFill"
progFill.Size = UDim2.new(0, 0, 1, 0)
progFill.BackgroundColor3 = Color3.fromRGB(34, 197, 94)
progFill.BorderSizePixel = 0
progFill.Parent = progBg
Instance.new("UICorner", progFill).CornerRadius = UDim.new(1, 0)

-- Thanh kéo Speed (log scale 1x -> 1000x)
makeLabel(panel, "SliderCaption", UDim2.new(1, -28, 0, 18), UDim2.fromOffset(14, 90), "SPEED MULTIPLIER (1x - 1000x)", Color3.fromRGB(160, 174, 192))

local sliderTrack = Instance.new("TextButton")
sliderTrack.Name = "SliderTrack"
sliderTrack.Size = UDim2.new(1, -28, 0, 22)
sliderTrack.Position = UDim2.fromOffset(14, 112)
sliderTrack.BackgroundColor3 = Color3.fromRGB(32, 40, 56)
sliderTrack.Text = ""
sliderTrack.AutoButtonColor = false
sliderTrack.Parent = panel
Instance.new("UICorner", sliderTrack).CornerRadius = UDim.new(1, 0)

local sliderFill = Instance.new("Frame")
sliderFill.Name = "SliderFill"
sliderFill.Size = UDim2.new(0, 0, 1, 0)
sliderFill.BackgroundColor3 = Color3.fromRGB(0, 210, 255)
sliderFill.BorderSizePixel = 0
sliderFill.Parent = sliderTrack
Instance.new("UICorner", sliderFill).CornerRadius = UDim.new(1, 0)

local knob = Instance.new("Frame")
knob.Name = "Knob"
knob.Size = UDim2.fromOffset(24, 24)
knob.Position = UDim2.new(0, -12, 0.5, -12)
knob.BackgroundColor3 = Color3.new(1, 1, 1)
knob.BorderSizePixel = 0
knob.Parent = sliderTrack
Instance.new("UICorner", knob).CornerRadius = UDim.new(1, 0)

-- Nút điều khiển
local btnBoost = makeButton(panel, "BtnBoost", UDim2.new(0.31, -6, 0, 36), UDim2.fromOffset(14, 148), "BOOST: TẮT", Color3.fromRGB(71, 85, 105))
local btnReset201 = makeButton(panel, "BtnReset201", UDim2.new(0.33, -6, 0, 36), UDim2.new(0.33, 4, 0, 148), "RESET 201M", Color3.fromRGB(37, 99, 235))
local btnMax = makeButton(panel, "BtnMax", UDim2.new(0.31, -10, 0, 36), UDim2.new(0.67, 2, 0, 148), "1000X", Color3.fromRGB(225, 29, 72))

local statusLbl = makeLabel(panel, "StatusLbl", UDim2.new(1, -28, 0, 24), UDim2.fromOffset(14, 196), lastDiagText, Color3.fromRGB(148, 163, 184))

-- Chuyển đổi thang logarit
local function alphaToMult(alpha)
	alpha = math.clamp(alpha, 0, 1)
	return math.floor((MIN_MULT * (MAX_MULT / MIN_MULT) ^ alpha) + 0.5)
end

local function multToAlpha(mult)
	mult = math.clamp(mult, MIN_MULT, MAX_MULT)
	return math.log(mult / MIN_MULT) / math.log(MAX_MULT / MIN_MULT)
end

local function setMultiplier(mult)
	currentMult = math.clamp(math.floor(mult + 0.5), MIN_MULT, MAX_MULT)
	local alpha = multToAlpha(currentMult)
	sliderFill.Size = UDim2.new(alpha, 0, 1, 0)
	knob.Position = UDim2.new(alpha, -12, 0.5, -12)
	multBadge.Text = tostring(currentMult) .. "x"
end

local function refreshBoostButton()
	if boostEnabled then
		btnBoost.Text = "BOOST: BẬT"
		btnBoost.BackgroundColor3 = Color3.fromRGB(22, 163, 74)
	else
		btnBoost.Text = "BOOST: TẮT"
		btnBoost.BackgroundColor3 = Color3.fromRGB(71, 85, 105)
	end
end

local function resetRun()
	runActive = false
	runFinished = false
	runElapsed = 0
	runDistance = 0
	lastSeatPos = nil
	progFill.Size = UDim2.new(0, 0, 1, 0)
	distLbl.Text = "0.0 / 201m"
	timeLbl.Text = "0.00s"
end

-- Kéo slider
local dragging = false
local function updateSlider(input)
	local w = sliderTrack.AbsoluteSize.X
	if w <= 0 then return end
	local alpha = (input.Position.X - sliderTrack.AbsolutePosition.X) / w
	setMultiplier(alphaToMult(alpha))
end

sliderTrack.InputBegan:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
		dragging = true
		panel.Draggable = false
		updateSlider(input)
	end
end)

UserInputService.InputChanged:Connect(function(input)
	if dragging and (input.UserInputType == Enum.UserInputType.MouseMovement or input.UserInputType == Enum.UserInputType.Touch) then
		updateSlider(input)
	end
end)

UserInputService.InputEnded:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
		dragging = false
		panel.Draggable = true
	end
end)

-- Sự kiện nút
btnBoost.MouseButton1Click:Connect(function()
	boostEnabled = not boostEnabled
	refreshBoostButton()
end)

btnReset201.MouseButton1Click:Connect(resetRun)

btnMax.MouseButton1Click:Connect(function()
	setMultiplier(MAX_MULT)
	boostEnabled = true
	refreshBoostButton()
end)

local function setHudVisible(state)
	hudVisible = state
	panel.Visible = hudVisible
	toggleHudBtn.Text = hudVisible and "HUD: BẬT" or "HUD: TẮT"
end

toggleHudBtn.MouseButton1Click:Connect(function()
	setHudVisible(not hudVisible)
end)

UserInputService.InputBegan:Connect(function(input, processed)
	if not processed and input.KeyCode == Enum.KeyCode.RightShift then
		setHudVisible(not hudVisible)
	end
end)

-- Tìm khối vật lý chính của xe (Seat / VehicleSeat -> fallback quét gần nhân vật)
local function getVehicleRoot()
	local char = player.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	local hrp = char and char:FindFirstChild("HumanoidRootPart")
	local seat = hum and hum.SeatPart

	if seat and seat:IsA("BasePart") then
		local model = seat:FindFirstAncestorOfClass("Model")
		if model and model ~= char then
			return model.PrimaryPart or seat.AssemblyRootPart or seat, seat, model.Name
		end
		return seat.AssemblyRootPart or seat, seat, seat.Name
	end

	if not hrp then
		return nil, nil, nil
	end

	local bestRoot, bestName, bestDist = nil, nil, 14
	for _, obj in ipairs(workspace:GetDescendants()) do
		if obj:IsA("BasePart") and not obj.Anchored and not obj:IsDescendantOf(char) then
			local dist = (obj.Position - hrp.Position).Magnitude
			if dist < bestDist then
				local model = obj:FindFirstAncestorOfClass("Model")
				local lower = model and string.lower(model.Name) or ""
				if model and (
					model:FindFirstChildOfClass("VehicleSeat")
					or model:FindFirstChildOfClass("Seat")
					or string.find(lower, "bike")
					or string.find(lower, "moto")
					or string.find(lower, "drag")
				) then
					bestDist = dist
					bestRoot = model.PrimaryPart or obj.AssemblyRootPart or obj
					bestName = model.Name
				end
			end
		end
	end

	return bestRoot, nil, bestName
end

-- Vòng lặp cập nhật HUD, đo 201m và áp dụng boost
RunService.Heartbeat:Connect(function(dt)
	local root, seat, bikeName = getVehicleRoot()
	local bestText = bestTime and string.format("%.2fs", bestTime) or "--"

	if not root then
		lastSeatPos = nil
		speedLbl.Text = "0 KM/H"
		statusLbl.Text = "LỖI: Không tìm thấy xe | Best: " .. bestText
		return
	end

	local vel = root.AssemblyLinearVelocity
	local speedStuds = vel.Magnitude
	speedLbl.Text = string.format("%.0f KM/H", speedStuds * STUD_TO_M * 3.6)

	-- Đo quãng đường 201m
	local pos = root.Position
	if lastSeatPos and speedStuds > 6 then
		if not runActive and not runFinished then
			runActive = true
			runStartTime = os.clock()
		end
		if runActive then
			runDistance += (pos - lastSeatPos).Magnitude * STUD_TO_M
		end
	end
	lastSeatPos = pos

	if runActive then
		runElapsed = os.clock() - runStartTime
		if runDistance >= TRACK_DISTANCE then
			runDistance = TRACK_DISTANCE
			runFinished = true
			runActive = false
			if not bestTime or runElapsed < bestTime then
				bestTime = runElapsed
			end
		end
	end

	progFill.Size = UDim2.new(math.clamp(runDistance / TRACK_DISTANCE, 0, 1), 0, 1, 0)
	distLbl.Text = string.format("%.1f / 201m", runDistance)
	timeLbl.Text = string.format("%.2fs", runElapsed)

	-- Kiểm tra ga
	local flat = Vector3.new(vel.X, 0, vel.Z)
	local throttling = false
	if seat and seat:IsA("VehicleSeat") then
		throttling = seat.ThrottleFloat > 0.05
	else
		throttling = flat.Magnitude > 2 or UserInputService:IsKeyDown(Enum.KeyCode.W) or UserInputService:IsKeyDown(Enum.KeyCode.Up)
	end

	if boostEnabled and currentMult > 1 and throttling then
		local beforeSpd = flat.Magnitude
		local look = root.CFrame.LookVector
		local dir = flat.Magnitude > 2 and flat.Unit or Vector3.new(look.X, 0, look.Z).Unit
		local gain = (currentMult ^ 0.85) * 45 * dt
		local nextSpeed = math.min(flat.Magnitude + gain, 4000)
		root.AssemblyLinearVelocity = dir * nextSpeed + Vector3.new(0, vel.Y, 0)

		task.defer(function()
			if root and root.Parent then
				local afterSpd = Vector3.new(root.AssemblyLinearVelocity.X, 0, root.AssemblyLinearVelocity.Z).Magnitude
				statusLbl.Text = string.format("%s %dx | %.0f->%.0f SPS", bikeName or "Xe", currentMult, beforeSpd, afterSpd)
			end
		end)
	else
		statusLbl.Text = string.format("Xe: %s | Best: %s", bikeName or "Xe", bestText)
	end
end)

setMultiplier(1)
refreshBoostButton()
setHudVisible(true)
