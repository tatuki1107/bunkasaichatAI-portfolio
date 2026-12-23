import { useEffect, useRef } from 'react'
import * as BABYLON from '@babylonjs/core'
import '@babylonjs/loaders'
import './YuiScene.css'

interface YuiSceneProps {
  emotion: string
  isSpeaking: boolean
}

/**
 * Babylon.jsを使用した3Dシーンコンポーネント
 *
 * 🎨 3Dモデルの配置場所:
 * - public/models/yui.glb または yui.vrm
 * - VRM、glTF、GLB形式に対応
 *
 * 📝 モデル差し替え手順:
 * 1. public/models/ ディレクトリに3Dモデルファイルを配置
 * 2. 下記の MODEL_PATH を適切なパスに変更
 * 3. 必要に応じてカメラ位置やスケールを調整
 */
function YuiScene({ emotion, isSpeaking }: YuiSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<BABYLON.Scene | null>(null)
  const meshRef = useRef<BABYLON.AbstractMesh | null>(null)

  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    console.log('🖼️ Canvas要素サイズ:',
      'width:', canvas.width,
      'height:', canvas.height,
      'clientWidth:', canvas.clientWidth,
      'clientHeight:', canvas.clientHeight
    )

    const engine = new BABYLON.Engine(canvas, true)
    console.log('⚙️ Babylon.jsエンジン初期化完了')

    // シーン作成
    const scene = new BABYLON.Scene(engine)
    // 背景色を暗めに設定（オブジェクトが見やすいように）
    scene.clearColor = new BABYLON.Color4(0.1, 0.1, 0.2, 1.0)
    sceneRef.current = scene

    console.log('🎬 Babylon.jsシーン初期化完了')

    // カメラ設定（正面から見る）- 位置固定
    const camera = new BABYLON.ArcRotateCamera(
      'camera',
      0,                  // 水平角度（0 = 正面）
      Math.PI / 2.2,      // 垂直角度（少し下から見上げる）
      1.9,                // 距離（さらに拡大）
      new BABYLON.Vector3(0, 0.5, 0),  // ターゲット（さらに下）
      scene
    )
    // カメラ操作を無効化（位置固定）
    // camera.attachControl(canvas, true)
    // camera.lowerRadiusLimit = 1.5
    // camera.upperRadiusLimit = 10

    // ライト設定（正面から明るく）
    const light = new BABYLON.HemisphericLight(
      'light',
      new BABYLON.Vector3(0, 1, 0),
      scene
    )
    light.intensity = 1.2  // 環境光を強く（陰を減らす）

    // 正面からのメインライト（顔全体を明るく照らす）
    const frontLight = new BABYLON.DirectionalLight(
      'frontLight',
      new BABYLON.Vector3(0, -0.2, -1),  // やや上から正面
      scene
    )
    frontLight.intensity = 1.8  // より明るく

    // 目の位置を照らすポイントライト
    const eyeLight = new BABYLON.PointLight(
      'eyeLight',
      new BABYLON.Vector3(0, 1.5, 2),  // 正面やや上（目の高さ）
      scene
    )
    eyeLight.intensity = 1.0
    eyeLight.diffuse = new BABYLON.Color3(1, 1, 1)

    // 補助ライト（下からの反射光）
    const fillLight = new BABYLON.HemisphericLight(
      'fillLight',
      new BABYLON.Vector3(0, -1, 0),  // 下から
      scene
    )
    fillLight.intensity = 0.4
    fillLight.groundColor = new BABYLON.Color3(0.8, 0.8, 0.9)

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 🎨 3Dモデル読み込み部分
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    // ⚠️ モデルファイルのパスをここで指定してください
    // 例: '/models/yui.glb', '/models/yui.vrm', '/models/character.gltf'
    const MODEL_PATH = '/models/yui.glb'

    // 仮の3Dオブジェクトを直接作成（モデルファイルがないため）
    const createFallbackObject = () => {
      console.log('🎭 仮の3Dオブジェクトを作成します')
      console.log('📊 シーン情報:',
        'meshes:', scene.meshes.length,
        'lights:', scene.lights.length,
        'cameras:', scene.cameras.length
      )

      // 頭（球体）- より大きく、カメラの前に配置
      const head = BABYLON.MeshBuilder.CreateSphere(
        'head',
        { diameter: 1.2 },  // サイズを2倍に
        scene
      )
      head.position = new BABYLON.Vector3(0, 1.2, 0)  // 位置を調整

      // 体（円柱）
      const body = BABYLON.MeshBuilder.CreateCylinder(
        'body',
        { height: 1.5, diameter: 0.8 },  // サイズを大きく
        scene
      )
      body.position = new BABYLON.Vector3(0, 0.4, 0)  // 相対位置

      // 腕（左）
      const leftArm = BABYLON.MeshBuilder.CreateCylinder(
        'leftArm',
        { height: 0.6, diameter: 0.15 },
        scene
      )
      leftArm.position = new BABYLON.Vector3(-0.35, 1.2, 0)
      leftArm.rotation.z = Math.PI / 6

      // 腕（右）
      const rightArm = BABYLON.MeshBuilder.CreateCylinder(
        'rightArm',
        { height: 0.6, diameter: 0.15 },
        scene
      )
      rightArm.position = new BABYLON.Vector3(0.35, 1.2, 0)
      rightArm.rotation.z = -Math.PI / 6

      // マテリアル（色）- より明るく鮮やかに
      const material = new BABYLON.StandardMaterial('material', scene)
      material.diffuseColor = new BABYLON.Color3(1, 0.5, 1) // 明るいピンク
      material.emissiveColor = new BABYLON.Color3(0.5, 0.2, 0.5) // 強い発光
      material.specularColor = new BABYLON.Color3(1, 1, 1) // ハイライト

      head.material = material
      body.material = material
      leftArm.material = material
      rightArm.material = material

      console.log('🎨 マテリアル設定完了')
      console.log('📍 頭の位置:',
        'x:', head.position.x,
        'y:', head.position.y,
        'z:', head.position.z
      )
      console.log('👁️ カメラの位置:',
        'x:', camera.position.x,
        'y:', camera.position.y,
        'z:', camera.position.z
      )
      console.log('🎯 カメラのターゲット:',
        'x:', camera.target.x,
        'y:', camera.target.y,
        'z:', camera.target.z
      )
      console.log('📏 カメラとの距離:', camera.radius)

      // グループ化（親子関係）
      body.parent = head
      leftArm.parent = head
      rightArm.parent = head

      meshRef.current = head

      console.log('✅ 仮の3Dオブジェクトを作成しました')
      console.log('💡 実際の3Dモデルを使用するには:')
      console.log('   1. client/public/models/yui.glb にモデルファイルを配置')
      console.log('   2. YuiScene.tsx の MODEL_PATH を確認')
    }

    // 3Dモデルの読み込み
    console.log('📥 3Dモデル読み込み開始:', MODEL_PATH)

    BABYLON.SceneLoader.ImportMesh(
      '',              // meshNames (空文字列=全メッシュ)
      '/models/',      // rootUrl (ディレクトリパス)
      'yui.glb',       // sceneFilename (ファイル名)
      scene,
      (meshes, _particleSystems, skeletons, animationGroups) => {
        console.log('✅ 3Dモデル読み込み成功!')
        console.log('📊 メッシュ数:', meshes.length)
        console.log('🦴 スケルトン数:', skeletons.length)
        console.log('🎬 アニメーション数:', animationGroups.length)

        if (meshes.length > 0) {
          // TransformNodeを作成してモデル全体の親にする
          const modelContainer = new BABYLON.TransformNode('modelContainer', scene)
          modelContainer.position = new BABYLON.Vector3(0, 0, 0)
          modelContainer.rotation.y = Math.PI / 2  // +90度回転

          console.log('🔄 コンテナノードを作成して回転: 90度')

          // 全メッシュをコンテナの子にする
          meshes.forEach((mesh, _index) => {
            if (mesh.parent === null) {
              // 親がないメッシュのみコンテナの子にする
              mesh.parent = modelContainer
              console.log(`  📦 ${mesh.name} をコンテナに追加`)
            }
          })

          // 最初のメッシュを参照として保存

          meshRef.current = modelContainer as any  // コンテナ全体を制御

          console.log('✅ モデル全体を回転させました')

          // スケルトン情報表示
          if (skeletons.length > 0) {
            skeletons.forEach((skeleton, index) => {
              console.log(`🦴 スケルトン${index}: ${skeleton.name}`)
            })
          }

          // アニメーション情報を保存
          if (animationGroups.length > 0) {
            animationGroups.forEach((anim, index) => {
              console.log(`🎞️ アニメーション${index}: ${anim.name}`)
              // 全てのアニメーションを停止状態にする
              anim.stop()
            })

            // アニメーション参照を保存（後で使用）
            ;(scene as any).yuiAnimations = animationGroups

            // デフォルトで「待機」アニメーションを再生
            const idleAnim = animationGroups.find(anim =>
              anim.name.includes('待機') && !anim.name.includes('待機2')
            )
            const idle2Anim = animationGroups.find(anim => anim.name.includes('待機2'))

            // 待機アニメーションをランダムで選択
            const defaultAnim = Math.random() > 0.5 ? (idleAnim || idle2Anim) : (idle2Anim || idleAnim)
            if (defaultAnim) {
              console.log('🎬 デフォルトアニメーション開始:', defaultAnim.name)
              defaultAnim.start(true, 1.0, defaultAnim.from, defaultAnim.to, false)
            }
          }

          console.log('✨ 3Dモデルの準備完了!')
        }
      },
      (event) => {
        // 読み込み進捗表示
        if (event.lengthComputable) {
          const percent = (event.loaded / event.total) * 100
          const loadedMB = (event.loaded / 1024 / 1024).toFixed(1)
          const totalMB = (event.total / 1024 / 1024).toFixed(1)
          console.log(`📥 読み込み中: ${percent.toFixed(1)}% (${loadedMB}MB / ${totalMB}MB)`)
        }
      },
      (_scene, message, exception) => {
        console.warn('⚠️ 3Dモデルが見つかりません。フォールバックオブジェクトを表示します。')
        console.error('エラー詳細:', message, exception)
        createFallbackObject()
      }
    )

    // レンダーループ
    let frameCount = 0
    engine.runRenderLoop(() => {
      scene.render()

      // 定期的にデバッグ情報を出力
      frameCount++
      if (frameCount === 1) {
        console.log('🎬 レンダリング開始')
        console.log('📊 初期メッシュ数:', scene.meshes.length)
      }
      if (frameCount === 100) {
        console.log('📊 100フレーム後のメッシュ数:', scene.meshes.length)
        scene.meshes.forEach((mesh, index) => {
          console.log(`  メッシュ${index}:`, mesh.name,
            'visible:', mesh.isVisible,
            'enabled:', mesh.isEnabled(),
            'pos:', mesh.position.x.toFixed(2), mesh.position.y.toFixed(2), mesh.position.z.toFixed(2)
          )
        })
      }
    })

    // リサイズ対応
    const handleResize = () => {
      engine.resize()
    }
    window.addEventListener('resize', handleResize)

    // クリーンアップ
    return () => {
      window.removeEventListener('resize', handleResize)
      scene.dispose()
      engine.dispose()
    }
  }, [])

  // 感情に応じたアニメーション
  useEffect(() => {
    if (!meshRef.current || !sceneRef.current) return

    const scene = sceneRef.current
    const animations = (scene as any).yuiAnimations as BABYLON.AnimationGroup[] | undefined
    let blendInterval: ReturnType<typeof setInterval> | null = null

    if (!animations || animations.length === 0) {
      // アニメーションがない場合は従来の動きを使用
      const mesh = meshRef.current
      switch (emotion) {
        case 'happy':
          mesh.position.y = Math.sin(Date.now() / 200) * 0.1 + 1
          break
        case 'sad':
          mesh.rotation.x = -0.3
          break
        case 'surprised':
          mesh.rotation.z = Math.sin(Date.now() / 100) * 0.1
          break
        case 'excited':
          mesh.rotation.y += 0.02
          break
        default:
          mesh.position.y = 1
          mesh.rotation.x = 0
          mesh.rotation.z = 0
      }
      return
    }

    // アニメーションを名前で検索
    const waveAnim = animations.find(anim => anim.name.includes('手を振る'))
    const thinkAnim = animations.find(anim => anim.name.includes('考える'))
    const surpriseAnim = animations.find(anim => anim.name.includes('驚き'))
    const bowAnim = animations.find(anim => anim.name.includes('お辞儀'))
    const idleAnim = animations.find(anim => anim.name.includes('待機') && !anim.name.includes('待機2'))
    const idle2Anim = animations.find(anim => anim.name.includes('待機2'))

    // 感情に応じてアニメーションを選択
    let selectedAnim = null

    switch (emotion) {
      case 'happy':
      case 'excited':
        // 嬉しい・興奮：手を振る
        selectedAnim = waveAnim
        break

      case 'surprised':
        // 驚き：驚きアニメーション
        selectedAnim = surpriseAnim
        break

      case 'sad':
        // 悲しい：お辞儀（謝る感じ）
        selectedAnim = bowAnim || thinkAnim
        break

      case 'neutral':
      default:
        // 通常：待機アニメーション（ランダムで切り替え）
        selectedAnim = Math.random() > 0.5 ? (idleAnim || idle2Anim) : (idle2Anim || idleAnim)
        // 待機がない場合は考えるモーション
        if (!selectedAnim) selectedAnim = thinkAnim
        break
    }

    // 選択されたアニメーションを滑らかに切り替え
    if (selectedAnim) {
      // 現在再生中のアニメーションを探す
      const currentAnim = animations.find(anim => anim.isPlaying)

      if (currentAnim && currentAnim !== selectedAnim) {
        // アニメーション切り替え（クロスフェード）
        console.log('🎬 アニメーション切り替え:', currentAnim.name, '→', selectedAnim.name)

        // 両方のアニメーションを同時に再生してブレンディング
        const blendDuration = 0.3 // 0.3秒でブレンド
        const blendFrames = Math.ceil(blendDuration * 60) // 60fps想定

        let blendFrame = 0

        // 新しいアニメーションを開始（最初はウェイト0）
        selectedAnim.setWeightForAllAnimatables(0)
        selectedAnim.start(true, 1.0, selectedAnim.from, selectedAnim.to, false)

        // 現在のアニメーションのウェイトを1に
        currentAnim.setWeightForAllAnimatables(1)

        // ブレンディングアニメーション
        blendInterval = setInterval(() => {
          blendFrame++
          const progress = blendFrame / blendFrames

          if (progress >= 1) {
            // ブレンド完了
            currentAnim.setWeightForAllAnimatables(0)
            currentAnim.stop()
            selectedAnim.setWeightForAllAnimatables(1)
            if (blendInterval) clearInterval(blendInterval)
          } else {
            // ウェイトを徐々に変更（イージング）
            const easeProgress = 1 - Math.pow(1 - progress, 3) // easeOutCubic
            currentAnim.setWeightForAllAnimatables(1 - easeProgress)
            selectedAnim.setWeightForAllAnimatables(easeProgress)
          }
        }, 1000 / 60) // 60fps

      } else if (!currentAnim) {
        // 初回再生
        console.log('🎬 アニメーション開始:', selectedAnim.name, '(感情:', emotion, ')')
        selectedAnim.setWeightForAllAnimatables(1)
        selectedAnim.start(true, 1.0, selectedAnim.from, selectedAnim.to, false)
      }
      // 同じアニメーションの場合は何もしない（継続再生）

    } else {
      console.warn('⚠️ 該当するアニメーションが見つかりません。感情:', emotion)
    }

    // クリーンアップ：インターバルをクリア
    return () => {
      if (blendInterval) {
        clearInterval(blendInterval)
      }
    }
  }, [emotion])

  // 話している間のアニメーション
  useEffect(() => {
    if (!meshRef.current || !sceneRef.current) return

    const scene = sceneRef.current
    const animations = (scene as any).yuiAnimations as BABYLON.AnimationGroup[] | undefined

    // アニメーションがある場合は感情ベースのアニメーションを継続
    // （すでに感情に応じてアニメーションが再生されているため）
    if (animations && animations.length > 0) {
      // アニメーション付きモデルの場合は何もしない
      // （感情のアニメーションが継続される）
      return
    }

    // フォールバックオブジェクトの場合のみ揺れを追加
    let animationId: number

    if (isSpeaking) {
      const animate = () => {
        if (meshRef.current) {
          // 話している間は少し揺れる
          meshRef.current.rotation.y = Math.sin(Date.now() / 200) * 0.05
        }
        animationId = requestAnimationFrame(animate)
      }
      animate()
    }

    return () => {
      if (animationId) {
        cancelAnimationFrame(animationId)
      }
    }
  }, [isSpeaking])

  return (
    <canvas
      ref={canvasRef}
      className="yui-canvas"
      touch-action="none"
    />
  )
}

export default YuiScene
